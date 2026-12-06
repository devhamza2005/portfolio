import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import type { RoadmapProject } from "@/config/roadmap";
import { roadmapFromDatabase } from "@/lib/roadmap/from-database";
import { db } from "@/server/db";

/**
 * Roadmap des projets, lue en base — seule source de vérité.
 *
 * Balises : `roadmap` (clé de la ressource — invalidée par chaque action du
 * back-office) et `portfolio`. Un enregistrement dans /admin/roadmap est donc
 * visible au rechargement suivant, comme pour le reste du contenu.
 *
 * ── Aucune donnée de repli ────────────────────────────────────────────────
 *
 * Auparavant, une base vide ou injoignable affichait la frise statique
 * d'origine (`ROADMAP_PROJECTS`) — mise en cache avec `cacheLife("max")`.
 * Une simple coupure de la base pouvait ainsi figer pour longtemps des
 * projets obsolètes (University Management…) et des avancements supposés.
 *
 * Désormais :
 *
 *  • table vide            → `[]`   : la section se masque (le back-office fait foi) ;
 *  • base indisponible     → `null` : la section se masque, et ce résultat
 *    n'est conservé que brièvement (`cacheLife("minutes")` : revalidé après
 *    une minute) — dès que la base répond, les vraies données reviennent,
 *    sans redéploiement ni action manuelle ;
 *  • lecture réussie       → données de la base, `cacheLife("max")`,
 *    invalidées par les actions du back-office (balise `roadmap`).
 *
 * Un seul `cacheLife` s'exécute par appel (branches exclusives), comme l'exige
 * Next.js. Le profil `minutes` (expiration 1 h) n'est pas « éphémère » : il
 * reste compatible avec le prérendu de la page.
 */
export async function getRoadmapProjects(): Promise<readonly RoadmapProject[] | null> {
  "use cache";
  cacheTag("roadmap", "portfolio");

  try {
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

    cacheLife("max");
    return rows.map(roadmapFromDatabase);
  } catch (error) {
    cacheLife("minutes");
    console.warn(
      "[queries/roadmap] base indisponible — section Roadmap masquée temporairement :",
      // Les erreurs Prisma commencent souvent par une ligne vide.
      error instanceof Error ? error.message.trim().split("\n")[0] : error,
    );
    return null;
  }
}
