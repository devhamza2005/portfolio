import { z } from "zod";

import { ROADMAP_STAGES } from "@/config/roadmap";

import {
  booleanField,
  optionalDate,
  optionalId,
  optionalText,
  requiredString,
  slugField,
  stringListField,
  nestedRowId,
} from "./common";

/** Roadmap des projets — un projet suivi et son avancement par étape. */

export const ROADMAP_STAGE_STATUSES = [
  { value: "NOT_STARTED", label: "À venir", description: "Étape non commencée" },
  { value: "IN_PROGRESS", label: "En cours", description: "Étape actuellement travaillée" },
  { value: "COMPLETED", label: "Terminée", description: "Étape confirmée comme achevée" },
  { value: "BLOCKED", label: "Bloquée", description: "Étape arrêtée, en attente d'un déblocage" },
] as const;

/** Libellés FR des dix étapes — uniquement pour le back-office (francophone). */
export const ROADMAP_STAGE_OPTIONS = [
  { value: "idea", label: "01 · Idée & analyse du besoin" },
  { value: "spec", label: "02 · Cahier des charges" },
  { value: "uml", label: "03 · Modélisation UML" },
  { value: "architecture", label: "04 · Architecture" },
  { value: "database", label: "05 · Base de données" },
  { value: "development", label: "06 · Développement" },
  { value: "tests", label: "07 · Tests" },
  { value: "cicd", label: "08 · Intégration continue (CI/CD)" },
  { value: "deployment", label: "09 · Déploiement" },
  { value: "maintenance", label: "10 · Maintenance" },
] as const satisfies readonly { value: (typeof ROADMAP_STAGES)[number]; label: string }[];

const stageSchema = z
  .object({
    id: nestedRowId(),
    stage: z.enum(ROADMAP_STAGES, { error: "Étape inconnue" }),
    status: z
      .enum(["NOT_STARTED", "IN_PROGRESS", "COMPLETED", "BLOCKED"])
      .default("NOT_STARTED"),
    description: optionalText(1000),
    startedAt: optionalDate(),
    completedAt: optionalDate(),
  })
  .refine(
    (value) => !value.startedAt || !value.completedAt || value.completedAt >= value.startedAt,
    { message: "La date de fin précède la date de début", path: ["completedAt"] },
  );

export const roadmapProjectSchema = z.object({
  key: slugField(),
  name: requiredString("Le nom", 160),
  projectId: optionalId(),
  techs: stringListField(12),
  visible: booleanField(true),
  stages: z
    .array(stageSchema)
    .max(ROADMAP_STAGES.length, `${ROADMAP_STAGES.length} étapes maximum`)
    .optional()
    .default([])
    .refine(
      (stages) => new Set(stages.map((item) => item.stage)).size === stages.length,
      "Chaque étape ne peut apparaître qu'une seule fois",
    ),
});

export type RoadmapProjectInput = z.input<typeof roadmapProjectSchema>;
