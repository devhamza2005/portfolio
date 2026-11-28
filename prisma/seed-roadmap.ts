import type { PrismaClient } from "../src/generated/prisma/client";
import { ROADMAP_PROJECTS, ROADMAP_STAGES, type StageStatus } from "../src/config/roadmap";

/**
 * Reprise de la roadmap d'origine (`src/config/roadmap.ts`) en base.
 *
 * ── Idempotent ET non destructif ──────────────────────────────────────────
 *
 * Un projet de roadmap n'est créé que si sa clé n'existe pas encore. Un
 * projet déjà présent n'est JAMAIS modifié : une fois en base, c'est le
 * back-office qui fait foi, et relancer `db:seed` n'écrase aucune saisie.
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

export async function seedRoadmap(db: PrismaClient, step: (message: string) => void) {
  let created = 0;

  for (const [order, item] of ROADMAP_PROJECTS.entries()) {
    const existing = await db.roadmapProject.findUnique({ where: { key: item.id } });
    if (existing) continue;

    const project = item.slug
      ? await db.project.findUnique({ where: { slug: item.slug }, select: { id: true } })
      : null;

    await db.roadmapProject.create({
      data: {
        key: item.id,
        name: item.name,
        techs: [...item.techs],
        projectId: project?.id ?? null,
        order,
        stages: {
          create: ROADMAP_STAGES.map((stage, stageOrder) => ({
            stage,
            status: STATUS[item.stages[stage]],
            order: stageOrder,
          })),
        },
      },
    });
    created += 1;
  }

  step(
    created
      ? `Roadmap : ${created} projet(s) repris de src/config/roadmap.ts`
      : "Roadmap déjà en base — rien modifié",
  );
}
