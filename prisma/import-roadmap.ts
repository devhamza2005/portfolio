/**
 * ═══════════════════════════════════════════════════════════════════════════
 *  IMPORT DE LA ROADMAP — et de rien d'autre
 * ═══════════════════════════════════════════════════════════════════════════
 *
 *  Simulation (par défaut — n'écrit RIEN) :
 *    npm run db:import-roadmap
 *
 *  Import réel :
 *    npm run db:import-roadmap -- --apply
 *
 *  Ce script ne touche QU'aux tables `roadmap_projects` et `roadmap_stages`.
 *  Il ne crée que les projets de roadmap absents (clé stable) et ne modifie
 *  jamais un projet déjà présent : relancé, il ne fait rien. Contrairement à
 *  `db:seed`, il ne lit ni n'écrit le profil, les projets, la stack, etc.
 *
 *  Prérequis : la migration `add_project_roadmap` doit être appliquée
 *  (`npm run db:deploy`). Le script le vérifie et s'arrête sinon.
 *
 *  La base visée est celle de DIRECT_DATABASE_URL (sinon DATABASE_URL) :
 *  son hôte est affiché avant toute écriture.
 */

import "dotenv/config";

import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "../src/generated/prisma/client";
import { seedRoadmap } from "./seed-roadmap";

const APPLY = process.argv.includes("--apply");

const connectionString = process.env["DIRECT_DATABASE_URL"] || process.env["DATABASE_URL"];
if (!connectionString) {
  throw new Error("DATABASE_URL est absent. Copiez .env.example en .env avant de lancer l'import.");
}

function host(url: string): string {
  try {
    const parsed = new URL(url);
    return `${parsed.hostname}${parsed.pathname}`;
  } catch {
    return "inconnu";
  }
}

const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString, max: 1, connectionTimeoutMillis: 20_000 }),
});

async function main() {
  console.log(`\n🗺️  Import de la roadmap — base : ${host(connectionString!)}`);
  console.log(`   Mode : ${APPLY ? "IMPORT RÉEL (--apply)" : "SIMULATION — aucune écriture (ajoutez --apply)"}\n`);

  // La migration est-elle appliquée ? Une table absente lève une erreur P2021.
  try {
    await db.roadmapProject.count();
  } catch {
    console.error(
      "❌ Table `roadmap_projects` introuvable : appliquez d'abord la migration\n" +
        "   add_project_roadmap avec `npm run db:deploy`. Rien n'a été écrit.",
    );
    process.exitCode = 1;
    return;
  }

  const report = await seedRoadmap(db, (message) => console.log(`  → ${message}`), {
    dryRun: !APPLY,
  });

  console.log("");
  console.table(
    report.map((line) => ({
      clé: line.key,
      projet: line.name,
      action: line.action === "create" ? (APPLY ? "créé" : "à créer") : "déjà présent — intact",
      "étude de cas": line.linkedTo ?? "—",
      "étapes terminées": `${line.completed}/10`,
      "en cours": line.inProgress,
    })),
  );

  if (!APPLY && report.some((line) => line.action === "create")) {
    console.log("\n   Simulation terminée. Pour importer : npm run db:import-roadmap -- --apply\n");
  }
}

main()
  .catch((error: unknown) => {
    console.error("\n❌ Échec de l'import :\n", error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
