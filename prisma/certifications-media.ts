/**
 * ═══════════════════════════════════════════════════════════════════════════
 *  TRANSFERT DES MÉDIAS DE CERTIFICATIONS VERS CLOUDINARY (release candidate)
 * ═══════════════════════════════════════════════════════════════════════════
 *
 *  Simulation (par défaut — n'envoie RIEN, n'écrit RIEN) :
 *    npm run db:certifications-media
 *
 *  Vérification distante en lecture seule (Cloudinary + base cible) :
 *    npm run db:certifications-media -- --check-remote
 *
 *  Application (téléversement + association en base, sur autorisation) :
 *    npm run db:certifications-media -- --apply --confirm-host=<hôte exact de la base>
 *
 *  Pourquoi : en production, les fichiers de `public/uploads` (ignorés par
 *  Git) n'existent pas ; les images et PDF des certifications doivent vivre
 *  sur Cloudinary, comme le reste des médias.
 *
 *  Garanties :
 *   • PÉRIMÈTRE FERMÉ — seuls les 6 fichiers du tableau ci-dessous, chacun
 *     épinglé par son empreinte SHA-256 : un fichier modifié ou remplacé est
 *     refusé, aucun autre fichier ne peut partir.
 *   • IDEMPOTENT — identifiants publics FIXES (`<dossier>/certifications/…`) :
 *     un fichier déjà présent sur Cloudinary avec la même taille est réutilisé,
 *     jamais re-téléversé (`overwrite: false`) ; une taille différente bloque.
 *   • NON DESTRUCTIF — une certification n'est associée que si son image /
 *     son PDF est VIDE ou pointe déjà vers la cible ; toute autre valeur
 *     (ajout manuel depuis /admin) est signalée en CONFLIT et laissée intacte.
 *     Aucune suppression, ni sur Cloudinary ni en base.
 *   • ATOMIQUE en base — une seule transaction pour les associations.
 *   • Conventions du site respectées (src/server/storage/cloudinary.ts) :
 *     images en `image`, PDF en `raw` avec l'extension dans l'identifiant,
 *     sinon le fichier téléchargé n'est pas reconnu.
 *   • Aucun secret affiché : seuls l'hôte de la base et le nom du cloud.
 *
 *  Rollback : voir PORTFOLIO_V2_RELEASE_READINESS.md (§ 17).
 */

import "dotenv/config";

import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { PrismaPg } from "@prisma/adapter-pg";
import { v2 as cloudinary } from "cloudinary";

import { PrismaClient } from "../src/generated/prisma/client";

type Asset = {
  kind: "image" | "pdf";
  /** Chemin relatif au dépôt. */
  file: string;
  sha256: string;
  bytes: number;
  /** Identifiant public FIXE, sans le dossier racine. */
  publicId: string;
  alt: string;
};

export type CertificationMedia = {
  name: string;
  issuer: string;
  image: Asset;
  pdf: Asset;
};

/** Correspondance vérifiée le 06/12/2026 (contenu des PDF et des images contrôlé). */
export const CERTIFICATION_MEDIA: CertificationMedia[] = [
  {
    name: "CCNA — Présentation des réseaux",
    issuer: "Cisco Networking Academy — SUPEMIR",
    image: {
      kind: "image",
      file: "public/uploads/general/ccna-introduction-networks-4802a59a46d9.png",
      sha256: "fdb1ee5bf980ff5704da86d49f4fbc4bf01a1320641af596f9cc1838d1961921",
      bytes: 507948,
      publicId: "certifications/ccna-introduction-networks",
      alt: "CCNA Introduction Networks",
    },
    pdf: {
      kind: "pdf",
      file: "public/uploads/general/certif-ccna1-d7fd59e2233f.pdf",
      sha256: "97995b1676334000ae45d7927664da94b3cf57acea5a8b328805a6f5cb5befdc",
      bytes: 257855,
      publicId: "certifications/ccna-introduction-networks.pdf",
      alt: "certif ccna1",
    },
  },
  {
    name: "CCNA — Commutation, routage et réseaux sans fil",
    issuer: "Cisco Networking Academy",
    image: {
      kind: "image",
      file: "public/uploads/general/ccna-switching-routing-wireless-c79c6516f6cc.png",
      sha256: "e6d0e91690e6ee5bed0786e14eebb326adcd68d6e63bdf3444b12907f2cdc511",
      bytes: 743077,
      publicId: "certifications/ccna-switching-routing-wireless",
      alt: "CCNA Switching Routing Wireless",
    },
    pdf: {
      kind: "pdf",
      file: "public/uploads/general/certificat-ccna-3-f972c3364efa.pdf",
      sha256: "cad12aee85f5fda6fb48b894862778226d60304bcb486cae2b073da34f9803d9",
      bytes: 1171792,
      publicId: "certifications/ccna-switching-routing-wireless.pdf",
      alt: "certificat ccna 3",
    },
  },
  {
    name: "NDG Linux Unhatched",
    issuer: "Cisco Networking Academy — NDG",
    image: {
      kind: "image",
      file: "public/uploads/general/ndg-linux-unhatched-b1df4dc4b84c.png",
      sha256: "140e746922da589ad2f562d53004591c32e9063069583a93149bcd2dcd5285c3",
      bytes: 272697,
      publicId: "certifications/ndg-linux-unhatched",
      alt: "NDG Linux Unhatched",
    },
    pdf: {
      kind: "pdf",
      file: "public/uploads/general/certificat-linux-20aea48c8c03.pdf",
      sha256: "e18621f80aac13942eef95353e23be7b09f0d28f3e9f5b0ed90a37e5af514fb2",
      bytes: 176131,
      publicId: "certifications/ndg-linux-unhatched.pdf",
      alt: "certificat linux",
    },
  },
];

// ───────────────────────────────────────────────────────────────────────────

const args = process.argv.slice(2);
const APPLY = args.includes("--apply");
const CHECK_REMOTE = APPLY || args.includes("--check-remote");
const CONFIRM_HOST = args.find((arg) => arg.startsWith("--confirm-host="))?.split("=")[1];

const PNG = [0x89, 0x50, 0x4e, 0x47];
const PDF = [0x25, 0x50, 0x44, 0x46]; // %PDF

type Remote = { url: string; bytes: number; width: number | null; height: number | null } | null;
type Kind = "PRÊT" | "DÉJÀ À JOUR" | "ENVOI" | "ASSOCIATION" | "CONFLIT" | "BLOQUÉ";
const lines: { kind: Kind; detail: string }[] = [];
const log = (kind: Kind, detail: string) => lines.push({ kind, detail });

function rootFolder(): string {
  const folder = (process.env["CLOUDINARY_FOLDER"] ?? "").trim().replace(/^\/+|\/+$/g, "");
  return folder || "portfolio";
}

function resourceType(asset: Asset): "image" | "raw" {
  return asset.kind === "pdf" ? "raw" : "image";
}

/** Contrôle local : présence, taille, empreinte, signature du format. */
async function verifyLocal(asset: Asset): Promise<Buffer> {
  const data = await readFile(path.resolve(process.cwd(), asset.file));
  const sha = createHash("sha256").update(data).digest("hex");
  if (sha !== asset.sha256 || data.byteLength !== asset.bytes)
    throw new Error(`${asset.file} : contenu différent de la version vérifiée (empreinte ou taille) — refusé.`);
  const magic = asset.kind === "pdf" ? PDF : PNG;
  if (!magic.every((byte, index) => data[index] === byte))
    throw new Error(`${asset.file} : signature de format inattendue — refusé.`);
  return data;
}

function configureCloudinary(): string {
  const cloud = process.env["CLOUDINARY_CLOUD_NAME"];
  const key = process.env["CLOUDINARY_API_KEY"];
  const secret = process.env["CLOUDINARY_API_SECRET"];
  if (!cloud || !key || !secret) throw new Error("Identifiants Cloudinary absents (CLOUDINARY_CLOUD_NAME / _API_KEY / _API_SECRET).");
  cloudinary.config({ cloud_name: cloud, api_key: key, api_secret: secret, secure: true });
  return cloud;
}

async function findRemote(asset: Asset): Promise<Remote> {
  try {
    const result = await cloudinary.api.resource(`${rootFolder()}/${asset.publicId}`, { resource_type: resourceType(asset) });
    return {
      url: String(result.secure_url),
      bytes: Number(result.bytes),
      width: typeof result.width === "number" ? result.width : null,
      height: typeof result.height === "number" ? result.height : null,
    };
  } catch (error: unknown) {
    const status = (error as { error?: { http_code?: number } }).error?.http_code;
    if (status === 404) return null;
    throw error;
  }
}

async function upload(asset: Asset, data: Buffer): Promise<NonNullable<Remote>> {
  const result = await new Promise<Record<string, unknown>>((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { public_id: `${rootFolder()}/${asset.publicId}`, resource_type: resourceType(asset), overwrite: false },
      (error, uploaded) => (error ? reject(new Error(error.message)) : resolve(uploaded as unknown as Record<string, unknown>)),
    );
    stream.end(data);
  });
  return {
    url: String(result["secure_url"]),
    bytes: Number(result["bytes"]),
    width: typeof result["width"] === "number" ? result["width"] : null,
    height: typeof result["height"] === "number" ? result["height"] : null,
  };
}

async function main() {
  const connectionString = process.env["DIRECT_DATABASE_URL"] || process.env["DATABASE_URL"];
  if (!connectionString) throw new Error("DATABASE_URL est absent.");
  const host = new URL(connectionString).hostname;
  const isLocal = ["localhost", "127.0.0.1", "::1", "[::1]"].includes(host);
  if (APPLY && !isLocal && CONFIRM_HOST !== host)
    throw new Error(`Base distante (${host}) : --apply exige --confirm-host=${host}. Rien n'a été envoyé ni écrit.`);

  console.log(`\n🖼️  Médias des certifications → Cloudinary — base : ${host}`);
  console.log(`   Mode : ${APPLY ? "APPLICATION" : CHECK_REMOTE ? "VÉRIFICATION DISTANTE (lecture seule)" : "SIMULATION LOCALE — aucun appel réseau"}`);

  // 1. Fichiers locaux — toujours vérifiés.
  const data = new Map<Asset, Buffer>();
  for (const cert of CERTIFICATION_MEDIA)
    for (const asset of [cert.image, cert.pdf]) {
      data.set(asset, await verifyLocal(asset));
      log("PRÊT", `${asset.file} (${asset.bytes} o, sha256 ${asset.sha256.slice(0, 12)}…) → ${rootFolder()}/${asset.publicId} [${resourceType(asset)}]`);
    }

  // 2. Base cible : état des certifications (lecture).
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString, max: 2, connectionTimeoutMillis: 20_000 }) });
  try {
    const targets = new Map<CertificationMedia, { id: string; imageId: string | null; fileUrl: string | null; imageUrl: string | null }>();
    for (const cert of CERTIFICATION_MEDIA) {
      const rows = await db.certification.findMany({
        where: { name: cert.name, issuer: cert.issuer },
        select: { id: true, imageId: true, fileUrl: true, image: { select: { url: true } } },
      });
      if (rows.length !== 1) {
        log("BLOQUÉ", `« ${cert.name} » : ${rows.length} ligne(s) en base (1 attendue) — lancer d'abord db:content-v2`);
        continue;
      }
      const row = rows[0]!;
      targets.set(cert, { id: row.id, imageId: row.imageId, fileUrl: row.fileUrl, imageUrl: row.image?.url ?? null });
    }

    if (!CHECK_REMOTE) {
      for (const [cert, row] of targets)
        log("PRÊT", `« ${cert.name} » : image actuelle ${row.imageUrl ?? "—"} · PDF actuel ${row.fileUrl ?? "—"}`);
      return report();
    }

    // 3. Cloudinary : réutiliser l'existant, sinon téléverser (seulement avec --apply).
    const cloud = configureCloudinary();
    console.log(`   Cloud : ${cloud} · dossier : ${rootFolder()}/certifications`);
    const remote = new Map<Asset, NonNullable<Remote>>();
    for (const cert of CERTIFICATION_MEDIA)
      for (const asset of [cert.image, cert.pdf]) {
        const found = await findRemote(asset);
        if (found && found.bytes !== asset.bytes) {
          log("CONFLIT", `${asset.publicId} existe déjà sur Cloudinary avec une autre taille (${found.bytes} o) — non remplacé`);
          continue;
        }
        if (found) {
          log("DÉJÀ À JOUR", `${asset.publicId} déjà présent — réutilisé`);
          remote.set(asset, found);
        } else if (APPLY) {
          remote.set(asset, await upload(asset, data.get(asset)!));
          log("ENVOI", `${asset.publicId} téléversé`);
        } else log("ENVOI", `${asset.publicId} serait téléversé`);
      }

    // 4. Associations en base (transaction), sous garde.
    const plan = async (write: boolean) =>
      db.$transaction(async (tx) => {
        for (const [cert, row] of targets) {
          const image = remote.get(cert.image);
          const pdf = remote.get(cert.pdf);
          const publicImageId = `${rootFolder()}/${cert.image.publicId}`;

          // Image : Media réutilisé par son identifiant public, jamais dupliqué.
          const existingMedia = await tx.media.findFirst({ where: { publicId: publicImageId }, select: { id: true } });
          if (row.imageId && row.imageId !== existingMedia?.id) {
            log("CONFLIT", `« ${cert.name} » : une autre image est déjà associée — laissée intacte`);
          } else if (row.imageId) {
            log("DÉJÀ À JOUR", `« ${cert.name} » : image associée`);
          } else if (image) {
            log("ASSOCIATION", `« ${cert.name} » : image → ${image.url}`);
            if (write) {
              const media =
                existingMedia ??
                (await tx.media.create({
                  data: {
                    url: image.url, provider: "CLOUDINARY", publicId: publicImageId, alt: cert.image.alt,
                    width: image.width, height: image.height, mime: "image/png", bytes: image.bytes, folder: "certifications",
                  },
                  select: { id: true },
                }));
              await tx.certification.update({ where: { id: row.id }, data: { imageId: media.id } });
            }
          } else {
            log("ASSOCIATION", `« ${cert.name} » : image → ${publicImageId} (après envoi)`);
          }

          if (row.fileUrl && row.fileUrl !== pdf?.url) {
            log("CONFLIT", `« ${cert.name} » : un autre PDF est déjà associé — laissé intact`);
          } else if (row.fileUrl) {
            log("DÉJÀ À JOUR", `« ${cert.name} » : PDF associé`);
          } else if (pdf) {
            log("ASSOCIATION", `« ${cert.name} » : PDF → ${pdf.url}`);
            if (write) await tx.certification.update({ where: { id: row.id }, data: { fileUrl: pdf.url } });
          } else {
            log("ASSOCIATION", `« ${cert.name} » : PDF → ${rootFolder()}/${cert.pdf.publicId} (après envoi)`);
          }
        }
      });

    await plan(false);
    if (APPLY) {
      if (lines.some((line) => line.kind === "CONFLIT" || line.kind === "BLOQUÉ")) {
        process.exitCode = 1;
        console.error("\n❌ Conflit ou blocage : aucune association écrite (les fichiers déjà envoyés restent réutilisables).");
        return report();
      }
      lines.length = 0;
      await plan(true);
      console.log("\n✅ Associations enregistrées (transaction validée).");
    }
    return report();
  } finally {
    await db.$disconnect();
  }
}

function report() {
  const order: Kind[] = ["CONFLIT", "BLOQUÉ", "ENVOI", "ASSOCIATION", "PRÊT", "DÉJÀ À JOUR"];
  for (const kind of order) {
    const group = lines.filter((line) => line.kind === kind);
    if (!group.length) continue;
    console.log(`\n── ${kind} (${group.length})`);
    for (const line of group) console.log(`  ${line.detail}`);
  }
  console.log(`\nBilan : ${order.map((kind) => `${kind}=${lines.filter((line) => line.kind === kind).length}`).join(" · ")}\n`);
}

// Exécuté seulement en ligne de commande (pas à l'import, ex. par les tests).
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((error: unknown) => {
    console.error("\n❌ Échec :", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
