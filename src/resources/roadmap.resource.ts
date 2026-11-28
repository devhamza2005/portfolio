import {
  ROADMAP_STAGE_OPTIONS,
  ROADMAP_STAGE_STATUSES,
  roadmapProjectSchema,
} from "@/schemas/roadmap.schema";

import { defineResource } from "./types";

/**
 * Roadmap des projets — avancement par étape du cycle de vie.
 *
 * Remplace l'édition manuelle de `src/config/roadmap.ts`. Les dix étapes et
 * leurs textes génériques (nom, description, livrables) restent traduits par
 * les dictionnaires FR/EN/AR ; seul ce qui est propre à chaque projet vit ici.
 *
 * Une étape non renseignée s'affiche « à venir » : rien n'est déduit. Ne
 * marquez « Terminée » qu'une étape réellement achevée.
 */
export const roadmapResource = defineResource({
  key: "roadmap",
  model: "roadmapProject",
  label: { singular: "Projet de la roadmap", plural: "Roadmap" },
  icon: "Route",
  description: "Avancement de vos projets, étape par étape (section « Roadmap » du site).",
  schema: roadmapProjectSchema,
  sortable: true,
  searchable: ["name", "key"],
  defaultSort: { field: "order", direction: "asc" },

  listInclude: { stages: true, project: { select: { title: true } } },

  nested: [{ field: "stages", model: "roadmapStage", foreignKey: "roadmapProjectId" }],

  columns: [
    { key: "name", label: "Projet", render: "title" },
    { key: "stages", label: "Étapes", render: "count", align: "right" },
    { key: "visible", label: "Visible", render: "toggle", align: "right" },
  ],

  emptyState: {
    title: "Roadmap vide",
    description:
      "Tant qu'aucun projet n'est enregistré ici, le site affiche la roadmap d'origine " +
      "(src/config/roadmap.ts). Lancez l'amorçage pour la reprendre, ou ajoutez un projet.",
  },

  fields: [
    { name: "name", label: "Nom affiché", type: "text", required: true, span: 8, group: "Projet", placeholder: "Gestion des conventions — Casa Prestations" },
    { name: "key", label: "Identifiant", type: "slug", from: "name", required: true, span: 4, group: "Projet", hint: "Technique et stable — ne le changez pas après coup." },
    { name: "projectId", label: "Étude de cas liée", type: "relation", to: "project", span: 8, group: "Projet", hint: "Facultatif. Le lien n'apparaît que si le projet est publié." },
    { name: "visible", label: "Visible sur le site", type: "switch", span: 4, group: "Projet" },
    { name: "techs", label: "Technologies", type: "tags", span: 12, group: "Projet", hint: "Entrée pour valider chaque technologie." },
    {
      name: "stages",
      label: "Étapes",
      type: "repeater",
      itemLabel: "Étape",
      max: 10,
      group: "Avancement",
      hint: "Une ligne par étape renseignée. Une étape absente s'affiche « à venir ».",
      fields: [
        { name: "stage", label: "Étape", type: "select", options: [...ROADMAP_STAGE_OPTIONS], required: true, span: 6 },
        { name: "status", label: "Statut", type: "select", options: [...ROADMAP_STAGE_STATUSES], span: 6 },
        { name: "startedAt", label: "Début (facultatif)", type: "date", span: 6 },
        { name: "completedAt", label: "Fin (facultatif)", type: "date", span: 6 },
        { name: "description", label: "Précision (facultative)", type: "textarea", rows: 2, span: 12 },
      ],
    },
  ],
});
