import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import { ROADMAP_PROJECTS, type RoadmapProject } from "@/config/roadmap";
import { roadmapFromDatabase } from "@/lib/roadmap/from-database";
import { db } from "@/server/db";

/**
 * Roadmap des projets, lue en base.
 *
 * Balises : `roadmap` (clé de la ressource — invalidée par chaque action du
 * back-office) et `portfolio`. Un enregistrement dans /admin/roadmap est donc
 * visible au rechargement suivant, comme pour le reste du contenu.
 *
 * ── Repli sur les données d'origine ───────────────────────────────────────
 *
 * Tant que la table est VIDE (base migrée mais pas encore amorcée) ou ABSENTE
 * (migration pas encore appliquée, par exemple en production avant
 * `db:deploy`), la frise affiche `ROADMAP_PROJECTS` — exactement ce qu'elle
 * montrait avant la migration. Aucun déploiement ne peut donc faire
 * disparaître la section ni faire échouer le build.
 *
 * Dès qu'une ligne existe (visible ou non), la base fait foi : masquer tous
 * les projets dans le back-office masque bien la section.
 */
export async function getRoadmapProjects(): Promise<readonly RoadmapProject[]> {
  "use cache";
  cacheTag("roadmap", "portfolio");
  cacheLife("max");

  try {
    const total = await db.roadmapProject.count();
    if (total === 0) return ROADMAP_PROJECTS;

    const rows = await db.roadmapProject.findMany({
      where: { visible: true },
      orderBy: [{ order: "asc" }, { name: "asc" }],
      select: {
        key: true,
        name: true,
        techs: true,
        project: { select: { slug: true, published: true } },
        stages: {
          orderBy: { order: "asc" },
          select: {
            stage: true,
            status: true,
            description: true,
            startedAt: true,
            completedAt: true,
          },
        },
      },
    });

    return rows.map(roadmapFromDatabase);
  } catch (error) {
    console.warn(
      "[queries/roadmap] table de roadmap indisponible — affichage des données d'origine :",
      // Les erreurs Prisma commencent souvent par une ligne vide.
      error instanceof Error ? error.message.trim().split("\n")[0] : error,
    );
    return ROADMAP_PROJECTS;
  }
}
