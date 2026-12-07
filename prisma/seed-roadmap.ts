import type { PrismaClient } from "../src/generated/prisma/client";
import { ROADMAP_PROJECTS, ROADMAP_STAGES, ROADMAP_VERIFIED_IDS, type StageStatus } from "../src/config/roadmap";

/**
 * Reprise de la roadmap d'origine (`src/config/roadmap.ts`) en base.
 *
 * Utilisé par `npm run db:seed` ET par le script dédié
 * `npm run db:import-roadmap` (prisma/import-roadmap.ts).
 *
 * ── Idempotent ET non destructif ──────────────────────────────────────────
 *
 * Un projet de roadmap n'est créé que si sa clé n'existe pas encore. Un
 * projet déjà présent n'est JAMAIS modifié : une fois en base, c'est le
 * back-office qui fait foi, et relancer l'import n'écrase aucune saisie.
 * Aucune autre table n'est écrite.
 *
 * ── Fidélité ──────────────────────────────────────────────────────────────
 *
 * Les statuts sont recopiés tels quels, sans rien déduire ni compléter :
 *   completed → COMPLETED · current → IN_PROGRESS · pending → NOT_STARTED.
 * Aucune date ni précision n'est inventée — ces champs restent vides.
 * Le lien vers l'étude de cas est posé seulement si le projet existe en base.
 */

const STATUS: Record<StageStatus, "COMPLETED" | "IN_PROGRESS" | "NOT_STARTED" | "BLOCKED"> = {
  completed: "COMPLETED",
  current: "IN_PROGRESS",
  pending: "NOT_STARTED",
  blocked: "BLOCKED",
};

export type RoadmapImportLine = {
  key: string;
  name: string;
  action: "create" | "skip";
  /** Slug de l'étude de cas liée, si elle existe en base. */
  linkedTo: string | null;
  completed: number;
  inProgress: number;
};

export async function seedRoadmap(
  db: PrismaClient,
  step: (message: string) => void,
  options: { dryRun?: boolean } = {},
): Promise<RoadmapImportLine[]> {
  const report: RoadmapImportLine[] = [];

  for (const [order, item] of ROADMAP_PROJECTS.entries()) {
    const existing = await db.roadmapProject.findUnique({ where: { key: item.id } });

    const project = item.slug
      ? await db.project.findUnique({ where: { slug: item.slug }, select: { id: true } })
      : null;

    const statuses = ROADMAP_STAGES.map((stage) => item.stages[stage]);
    report.push({
      key: item.id,
      name: item.name,
      action: existing ? "skip" : "create",
      linkedTo: project ? item.slug : null,
      completed: statuses.filter((status) => status === "completed").length,
      inProgress: statuses.filter((status) => status === "current").length,
    });

    if (existing || options.dryRun) continue;

    await db.roadmapProject.create({
      data: {
        key: item.id,
        name: item.name,
        techs: [...item.techs],
        projectId: project?.id ?? null,
        order,
        // Avancement non vérifié (déduit) → importé masqué : voir ROADMAP_VERIFIED_IDS.
        visible: ROADMAP_VERIFIED_IDS.includes(item.id),
        stages: {
          create: ROADMAP_STAGES.map((stage, stageOrder) => ({
            stage,
            status: STATUS[item.stages[stage]],
            order: stageOrder,
          })),
        },
      },
    });
  }

  const created = report.filter((line) => line.action === "create").length;
  step(
    created
      ? `Roadmap : ${created} projet(s) ${options.dryRun ? "à reprendre" : "repris"} de src/config/roadmap.ts`
      : "Roadmap déjà en base — rien modifié",
  );

  return report;
}
