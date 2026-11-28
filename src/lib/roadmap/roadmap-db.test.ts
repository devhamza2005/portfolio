import { describe, expect, it } from "vitest";

import { ROADMAP_PROJECTS, ROADMAP_STAGES, completionRatio, currentStage } from "@/config/roadmap";
import {
  STATUS_FROM_DB,
  STATUS_TO_DB,
  roadmapFromDatabase,
  type DbRoadmapRow,
} from "@/lib/roadmap/from-database";
import { roadmapProjectSchema } from "@/schemas/roadmap.schema";

const row = (overrides: Partial<DbRoadmapRow> = {}): DbRoadmapRow => ({
  key: "demo",
  name: "Démo",
  techs: ["Spring Boot"],
  project: null,
  stages: [],
  ...overrides,
});

const stage = (
  id: string,
  status: DbRoadmapRow["stages"][number]["status"],
  extra: Partial<DbRoadmapRow["stages"][number]> = {},
) => ({ stage: id, status, description: null, startedAt: null, completedAt: null, ...extra });

describe("roadmapFromDatabase", () => {
  it("une étape absente de la base est « à venir » — rien n'est déduit", () => {
    const project = roadmapFromDatabase(row({ stages: [stage("idea", "COMPLETED")] }));
    expect(project.stages.idea).toBe("completed");
    for (const id of ROADMAP_STAGES.slice(1)) expect(project.stages[id]).toBe("pending");
    expect(completionRatio(project)).toBe(10);
  });

  it("traduit les quatre statuts, BLOCKED compris", () => {
    const project = roadmapFromDatabase(
      row({
        stages: [
          stage("idea", "COMPLETED"),
          stage("spec", "IN_PROGRESS"),
          stage("uml", "BLOCKED"),
          stage("architecture", "NOT_STARTED"),
        ],
      }),
    );
    expect([project.stages.idea, project.stages.spec, project.stages.uml, project.stages.architecture]).toEqual([
      "completed",
      "current",
      "blocked",
      "pending",
    ]);
    expect(currentStage(project)).toBe("spec");
    // Une étape bloquée n'est pas comptée comme terminée.
    expect(completionRatio(project)).toBe(10);
  });

  it("ignore une étape inconnue plutôt que de l'afficher", () => {
    const project = roadmapFromDatabase(row({ stages: [stage("hacked", "COMPLETED")] }));
    expect(Object.keys(project.stages)).toEqual([...ROADMAP_STAGES]);
    expect(completionRatio(project)).toBe(0);
  });

  it("ne lie l'étude de cas que si le projet est publié", () => {
    expect(roadmapFromDatabase(row({ project: { slug: "a", published: true } })).slug).toBe("a");
    expect(roadmapFromDatabase(row({ project: { slug: "a", published: false } })).slug).toBeNull();
    expect(roadmapFromDatabase(row()).slug).toBeNull();
  });

  it("transmet note et dates sans en inventer", () => {
    const project = roadmapFromDatabase(
      row({
        stages: [
          stage("tests", "COMPLETED", {
            description: "  Tests Vitest en CI  ",
            startedAt: new Date("2026-08-01T00:00:00Z"),
            completedAt: new Date("2026-08-14T00:00:00Z"),
          }),
          stage("cicd", "COMPLETED"),
        ],
      }),
    );
    expect(project.details?.tests).toEqual({
      note: "Tests Vitest en CI",
      startedAt: "2026-08-01",
      completedAt: "2026-08-14",
    });
    expect(project.details?.cicd).toBeUndefined();
    expect(roadmapFromDatabase(row()).details).toBeUndefined();
  });

  it("aller-retour fidèle avec les données d'origine (stratégie de migration)", () => {
    for (const original of ROADMAP_PROJECTS) {
      const migrated = roadmapFromDatabase(
        row({
          key: original.id,
          name: original.name,
          techs: [...original.techs],
          project: original.slug ? { slug: original.slug, published: true } : null,
          stages: ROADMAP_STAGES.map((id) => {
            const status = original.stages[id];
            if (status === "blocked") throw new Error("statut absent des données d'origine");
            return stage(id, STATUS_TO_DB[status]);
          }),
        }),
      );
      expect(migrated.stages).toEqual(original.stages);
      expect(migrated.slug).toBe(original.slug);
      expect(completionRatio(migrated)).toBe(completionRatio(original));
    }
  });

  it("les deux tables de correspondance sont cohérentes", () => {
    for (const [ui, db] of Object.entries(STATUS_TO_DB)) expect(STATUS_FROM_DB[db]).toBe(ui);
  });
});

describe("roadmapProjectSchema", () => {
  const valid = { key: "mon-projet", name: "Mon projet", techs: ["Java"], stages: [] };

  it("accepte un projet minimal", () => {
    expect(roadmapProjectSchema.parse(valid)).toMatchObject({ key: "mon-projet", visible: true });
  });

  it("refuse une étape en double", () => {
    const result = roadmapProjectSchema.safeParse({
      ...valid,
      stages: [{ stage: "idea" }, { stage: "idea", status: "COMPLETED" }],
    });
    expect(result.success).toBe(false);
  });

  it("refuse une étape ou un statut inconnu", () => {
    expect(roadmapProjectSchema.safeParse({ ...valid, stages: [{ stage: "launch" }] }).success).toBe(false);
    expect(
      roadmapProjectSchema.safeParse({ ...valid, stages: [{ stage: "idea", status: "DONE" }] }).success,
    ).toBe(false);
  });

  it("refuse une date de fin antérieure au début", () => {
    const result = roadmapProjectSchema.safeParse({
      ...valid,
      stages: [{ stage: "tests", startedAt: "2026-08-10", completedAt: "2026-08-01" }],
    });
    expect(result.success).toBe(false);
  });

  it("dates facultatives : vides acceptées, statut par défaut « à venir »", () => {
    const parsed = roadmapProjectSchema.parse({
      ...valid,
      stages: [{ stage: "idea", startedAt: "", completedAt: "", description: "" }],
    });
    expect(parsed.stages[0]).toEqual({
      stage: "idea",
      status: "NOT_STARTED",
      description: null,
      startedAt: null,
      completedAt: null,
    });
  });
});
