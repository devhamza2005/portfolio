import {
  ROADMAP_STAGES,
  type RoadmapProject,
  type StageDetail,
  type StageId,
  type StageStatus,
} from "@/config/roadmap";

/**
 * Conversion des lignes de la base vers le format affiché par la frise.
 *
 * Module pur : la frise publique et le Developer Terminal consomment le
 * même type `RoadmapProject` qu'avant la migration, si bien que leur rendu
 * — design, animations, interactions — ne change pas.
 *
 * Règle de prudence : une étape absente de la base est « à venir ». Aucun
 * statut n'est déduit d'un autre champ, aucune date n'est inventée.
 */

export type DbRoadmapStatus = "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED" | "BLOCKED";

export type DbRoadmapRow = {
  key: string;
  name: string;
  techs: string[];
  project: { slug: string; published: boolean } | null;
  stages: {
    stage: string;
    status: DbRoadmapStatus;
    description: string | null;
    startedAt: Date | null;
    completedAt: Date | null;
  }[];
};

export const STATUS_FROM_DB: Record<DbRoadmapStatus, StageStatus> = {
  NOT_STARTED: "pending",
  IN_PROGRESS: "current",
  COMPLETED: "completed",
  BLOCKED: "blocked",
};

export const STATUS_TO_DB: Record<Exclude<StageStatus, "blocked">, DbRoadmapStatus> = {
  pending: "NOT_STARTED",
  current: "IN_PROGRESS",
  completed: "COMPLETED",
};

const isStageId = (value: string): value is StageId =>
  (ROADMAP_STAGES as readonly string[]).includes(value);

const isoDate = (date: Date | null) => (date ? date.toISOString().slice(0, 10) : null);

export function roadmapFromDatabase(row: DbRoadmapRow): RoadmapProject {
  const stages = Object.fromEntries(ROADMAP_STAGES.map((stage) => [stage, "pending"])) as Record<
    StageId,
    StageStatus
  >;
  const details: Partial<Record<StageId, StageDetail>> = {};

  for (const item of row.stages) {
    // Une valeur hors des dix étapes connues est ignorée plutôt qu'affichée.
    if (!isStageId(item.stage)) continue;

    stages[item.stage] = STATUS_FROM_DB[item.status] ?? "pending";

    const detail: StageDetail = {
      note: item.description?.trim() || null,
      startedAt: isoDate(item.startedAt),
      completedAt: isoDate(item.completedAt),
    };
    if (detail.note || detail.startedAt || detail.completedAt) details[item.stage] = detail;
  }

  return {
    id: row.key,
    name: row.name,
    // Lien vers l'étude de cas seulement si elle est publiée : jamais de lien mort.
    slug: row.project?.published ? row.project.slug : null,
    techs: row.techs,
    stages,
    ...(Object.keys(details).length ? { details } : {}),
  };
}
