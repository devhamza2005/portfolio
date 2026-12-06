/**
 * ═══════════════════════════════════════════════════════════════════════════
 *  ROADMAP DES PROJETS — modèle de données
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * ── Où vivent les données ─────────────────────────────────────────────────
 *
 * L'avancement des projets est désormais en base (`RoadmapProject` /
 * `RoadmapStage`) et s'édite dans /admin/roadmap. Ce fichier conserve :
 *
 *  • la définition des dix étapes et de leurs technologies (structure fixe
 *    de la frise, traduite par les dictionnaires) ;
 *  • `ROADMAP_PROJECTS`, les données d'ORIGINE, qui servent à :
 *      – l'amorçage de la base (`prisma/seed-roadmap.ts`, idempotent) ;
 *      – l'affichage de repli tant que la table est vide ou absente (base
 *        pas encore migrée) — voir `src/server/queries/roadmap.ts`.
 *
 * Une fois la roadmap en base validée, `ROADMAP_PROJECTS` peut être retiré ;
 * il est conservé volontairement jusque-là.
 *
 * ── Ce qui est traduit, et ce qui ne l'est pas ────────────────────────────
 *
 * Noms d'étapes, descriptions et livrables passent par les dictionnaires
 * (`roadmap.stages.<id>`). Les noms de projets et de technologies restent
 * identiques dans les trois langues.
 */

/** Les dix étapes du cycle de vie, dans l'ordre. */
export const ROADMAP_STAGES = [
  "idea",
  "spec",
  "uml",
  "architecture",
  "database",
  "development",
  "tests",
  "cicd",
  "deployment",
  "maintenance",
] as const;

export type StageId = (typeof ROADMAP_STAGES)[number];

/**
 * `blocked` n'apparaît que pour une étape marquée « Bloquée » dans le
 * back-office : aucune donnée d'origine ne l'utilise.
 */
export type StageStatus = "completed" | "current" | "pending" | "blocked";

/** Précisions facultatives d'une étape, saisies dans le back-office. */
export type StageDetail = {
  note: string | null;
  /** Dates ISO (AAAA-MM-JJ) — sérialisables vers le composant client. */
  startedAt: string | null;
  completedAt: string | null;
};

/**
 * Technologies associées à chaque étape.
 *
 * Toutes proviennent de la stack réellement déclarée dans le portfolio ou de
 * faits vérifiables sur ce dépôt (Vercel, Docker, GitHub). Aucun outil n'est
 * ajouté pour « faire riche ».
 */
export const STAGE_TECHS: Record<StageId, readonly string[]> = {
  idea: ["Agile Scrum"],
  spec: ["UML", "Agile Scrum"],
  uml: ["UML", "Design Patterns"],
  architecture: ["Spring Boot", "REST", "Design Patterns"],
  database: ["PostgreSQL", "MySQL", "SQL"],
  development: ["Spring Boot", "React.js", "Java"],
  tests: ["SonarQube"],
  cicd: ["GitHub Actions", "Docker", "SonarQube"],
  deployment: ["Docker", "Vercel"],
  maintenance: ["Git", "GitHub"],
};

export type RoadmapProject = {
  id: string;
  /** Nom affiché — jamais traduit, c'est un nom propre. */
  name: string;
  /**
   * Slug du projet en base, quand il y existe : la carte renvoie alors vers
   * son étude de cas. `null` pour un projet qui n'est pas encore publié —
   * aucun lien n'est alors affiché plutôt qu'un lien mort.
   */
  slug: string | null;
  /** Stack du projet — noms de technologies, jamais traduits. */
  techs: readonly string[];
  /**
   * Avancement, étape par étape.
   *
   * ⚠️ CES VALEURS DÉCRIVENT L'AVANCEMENT RÉEL DES PROJETS.
   *
   * Elles ne sont pas déductibles automatiquement : `Project.status` en base
   * ne donne qu'un état global. Pour les projets marqués `COMPLETED` en base,
   * les dix étapes sont donc marquées terminées — c'est la seule lecture
   * défendable. Pour les autres, ces valeurs sont à confirmer et se corrigent
   * ici, en une ligne.
   */
  stages: Record<StageId, StageStatus>;
  /** Précisions par étape — absentes pour les données d'origine. */
  details?: Partial<Record<StageId, StageDetail>>;
};

/** Raccourci : les dix étapes au même état. */
function allStages(status: StageStatus): Record<StageId, StageStatus> {
  return Object.fromEntries(ROADMAP_STAGES.map((stage) => [stage, status])) as Record<
    StageId,
    StageStatus
  >;
}

export const ROADMAP_PROJECTS: readonly RoadmapProject[] = [
  {
    id: "conventions",
    name: "Gestion des conventions — Casa Prestations",
    slug: "convention-management-casa-prestations",
    techs: ["Spring Boot", "PostgreSQL", "Spring Security", "JWT"],
    // Marqué COMPLETED en base : les dix étapes sont derrière.
    stages: allStages("completed"),
  },
  {
    id: "cabinet",
    name: "Cabinet Médical — V1 & V2",
    slug: "cabinet-medical",
    techs: ["Java", "MySQL", "JavaFX"],
    stages: allStages("completed"),
  },
  {
    id: "parking",
    name: "Parking Management RFID",
    slug: "parking-management-rfid",
    // Stack confirmée par le propriétaire (06/12/2026) et vérifiée dans le code source.
    techs: ["Next.js", "Najm API", "Python", "OpenCV", "MQTT", "RFID"],
    stages: allStages("completed"),
  },
  {
    id: "portfolio",
    name: "Portfolio personnel",
    slug: null,
    techs: ["Next.js", "TypeScript", "Prisma", "PostgreSQL"],
    /**
     * Seul projet dont l'avancement est directement observable dans ce dépôt :
     * conçu, développé, base en place, déployé sur Vercel, et maintenu en
     * continu. `.github/workflows/ci.yml` exécute lint, vérification des
     * types, tests Vitest et build à chaque push — l'étape CI/CD est donc
     * bien terminée (phase 7).
     */
    stages: {
      idea: "completed",
      spec: "completed",
      uml: "completed",
      architecture: "completed",
      database: "completed",
      development: "completed",
      tests: "completed",
      cicd: "completed",
      deployment: "completed",
      maintenance: "current",
    },
  },
];

/**
 * Entrées dont l'avancement est VÉRIFIÉ : seules à être importées visibles
 * par `db:import-roadmap` sur une base vide. Les autres sont importées
 * MASQUÉES — leurs dix étapes « terminées » sont déduites du statut global,
 * pas constatées — et se réaffichent depuis /admin/roadmap une fois confirmées.
 * (University Management, projet retiré, ne fait plus partie des données.)
 */
export const ROADMAP_VERIFIED_IDS: readonly string[] = ["portfolio"];

/**
 * Statut d'ensemble d'un projet, déduit de ses étapes — jamais saisi à part,
 * donc jamais en contradiction avec elles :
 *
 *  • `completed`  (Terminé)          toutes les étapes jusqu'au déploiement
 *                                    sont terminées (la maintenance peut se poursuivre) ;
 *  • `finalizing` (En finalisation)  le développement est terminé, les
 *                                    dernières étapes sont en cours ou à venir ;
 *  • `development`(En développement) au moins une étape est commencée ;
 *  • `planned`    (Planifié)         aucune étape n'est commencée.
 *
 * Remplace l'ancien pourcentage : un ratio d'étapes n'a de sens que si chacune
 * est vérifiée, ce qui n'est pas le cas des projets en cours.
 */
export type ProjectPhase = "completed" | "finalizing" | "development" | "planned";

export function projectPhase(project: RoadmapProject): ProjectPhase {
  const beforeMaintenance = ROADMAP_STAGES.filter((stage) => stage !== "maintenance");
  if (beforeMaintenance.every((stage) => project.stages[stage] === "completed")) return "completed";
  if (project.stages.development === "completed") return "finalizing";
  const started = ROADMAP_STAGES.some(
    (stage) => project.stages[stage] === "completed" || project.stages[stage] === "current",
  );
  return started ? "development" : "planned";
}

/** Nombre d'étapes terminées SANS interruption depuis la première — trace le rail de la frise. */
export function completedPrefix(project: RoadmapProject): number {
  const index = ROADMAP_STAGES.findIndex((stage) => project.stages[stage] !== "completed");
  return index === -1 ? ROADMAP_STAGES.length : index;
}

/** Part d'étapes terminées, en pourcentage. */
export function completionRatio(project: RoadmapProject): number {
  const done = ROADMAP_STAGES.filter((stage) => project.stages[stage] === "completed").length;
  return Math.round((done / ROADMAP_STAGES.length) * 100);
}

/** Première étape en cours, s'il y en a une. */
export function currentStage(project: RoadmapProject): StageId | null {
  return ROADMAP_STAGES.find((stage) => project.stages[stage] === "current") ?? null;
}
