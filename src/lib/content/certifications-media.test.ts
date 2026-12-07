import { describe, expect, it } from "vitest";

// Le point d'entrée du script ne s'exécute qu'en ligne de commande :
// l'importer ici ne lit aucun fichier et ne contacte aucune base.
const { CERTIFICATION_MEDIA } = await import("../../../prisma/certifications-media");
const { CERTIFICATIONS } = await import("../../../prisma/content/portfolio-v2.data");

/**
 * Transfert des médias de certifications vers Cloudinary — correspondance.
 *
 * Les fichiers eux-mêmes sont ignorés par Git (public/uploads) : leur
 * empreinte est contrôlée par le script au moment de l'exécution. Ici, on
 * vérifie que la correspondance déclarée est cohérente et sans ambiguïté.
 */
describe("CERTIFICATION_MEDIA", () => {
  it("couvre exactement les trois certifications du contenu V2 (nom + organisme)", () => {
    const declared = CERTIFICATIONS.map((cert) => `${cert.name}|${cert.issuer}`).sort();
    const mapped = CERTIFICATION_MEDIA.map((cert) => `${cert.name}|${cert.issuer}`).sort();
    expect(mapped).toEqual(declared);
  });

  it("une image et un PDF par certification, du bon type", () => {
    for (const cert of CERTIFICATION_MEDIA) {
      expect(cert.image.kind).toBe("image");
      expect(cert.image.file).toMatch(/\.png$/);
      expect(cert.pdf.kind).toBe("pdf");
      expect(cert.pdf.file).toMatch(/\.pdf$/);
    }
  });

  it("identifiants publics fixes, uniques, rangés dans « certifications/ »", () => {
    const ids = CERTIFICATION_MEDIA.flatMap((cert) => [cert.image.publicId, cert.pdf.publicId]);
    expect(new Set(ids).size).toBe(6);
    for (const id of ids) expect(id).toMatch(/^certifications\/[a-z0-9-]+(\.pdf)?$/);
  });

  it("PDF en `raw` : extension dans l'identifiant ; image : sans extension (Cloudinary l'ajoute)", () => {
    for (const cert of CERTIFICATION_MEDIA) {
      expect(cert.pdf.publicId.endsWith(".pdf")).toBe(true);
      expect(cert.image.publicId).not.toMatch(/\.[a-z]+$/);
    }
  });

  it("chaque fichier est épinglé par une empreinte SHA-256 et une taille", () => {
    for (const asset of CERTIFICATION_MEDIA.flatMap((cert) => [cert.image, cert.pdf])) {
      expect(asset.sha256).toMatch(/^[0-9a-f]{64}$/);
      expect(asset.bytes).toBeGreaterThan(0);
      expect(asset.file.startsWith("public/uploads/")).toBe(true);
    }
  });

  it("aucun fichier sans rapport : seuls des fichiers de public/uploads/general", () => {
    const files = CERTIFICATION_MEDIA.flatMap((cert) => [cert.image.file, cert.pdf.file]);
    expect(new Set(files).size).toBe(6);
    for (const file of files) expect(file).toMatch(/^public\/uploads\/general\/[a-z0-9-]+\.(png|pdf)$/);
  });
});
