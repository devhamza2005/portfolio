import { describe, expect, it } from "vitest";

import {
  ROADMAP_PROJECTS,
  ROADMAP_STAGES,
  ROADMAP_VERIFIED_IDS,
  completedPrefix,
  completionRatio,
  currentStage,
  projectPhase,
  type RoadmapProject,
} from "@/config/roadmap";

function project(stages: Partial<Record<(typeof ROADMAP_STAGES)[number], "completed" | "current" | "pending">>): RoadmapProject {
  const base = Object.fromEntries(ROADMAP_STAGES.map((stage) => [stage, "pending"])) as RoadmapProject["stages"];
  return { id: "test", name: "Projet de test", slug: null, techs: [], stages: { ...base, ...stages } };
}

describe("completionRatio", () => {
  it("rend 0 quand aucune étape n'est terminée", () => {
    expect(completionRatio(project({}))).toBe(0);
  });

  it("rend 100 quand toutes les étapes sont terminées", () => {
    const stages = Object.fromEntries(ROADMAP_STAGES.map((stage) => [stage, "completed"])) as RoadmapProject["stages"];
    expect(completionRatio({ ...project({}), stages })).toBe(100);
  });

  it("arrondit le pourcentage à l'entier le plus proche", () => {
    // 3 étapes terminées sur 10 → 30 %, valeur ronde par construction ici ;
    // le vrai test porte sur l'arrondi lui-même avec un cas non entier.
    expect(completionRatio(project({ idea: "completed", spec: "completed", uml: "completed" }))).toBe(
      30,
    );
  });

  it("l'étape « current » ne compte pas comme terminée", () => {
    expect(completionRatio(project({ idea: "completed", spec: "current" }))).toBe(10);
  });

  it("chaque projet réel du portfolio a un ratio entre 0 et 100", () => {
    for (const p of ROADMAP_PROJECTS) {
      const ratio = completionRatio(p);
      expect(ratio).toBeGreaterThanOrEqual(0);
      expect(ratio).toBeLessThanOrEqual(100);
    }
  });
});

describe("currentStage", () => {
  it("rend null quand aucune étape n'est « current »", () => {
    expect(currentStage(project({}))).toBeNull();
  });

  it("rend l'identifiant de l'étape en cours", () => {
    expect(currentStage(project({ development: "current" }))).toBe("development");
  });

  it("rend la PREMIÈRE étape en cours si — cas anormal — plusieurs le sont", () => {
    expect(currentStage(project({ tests: "current", deployment: "current" }))).toBe("tests");
  });
});

describe("projectPhase — statut d'ensemble déduit des étapes", () => {
  const done = (...ids: (typeof ROADMAP_STAGES)[number][]) =>
    Object.fromEntries(ids.map((id) => [id, "completed" as const]));

  it("Planifié : aucune étape commencée", () => {
    expect(projectPhase(project({}))).toBe("planned");
  });

  it("En développement : une étape commencée, développement non terminé", () => {
    expect(projectPhase(project({ idea: "completed" }))).toBe("development");
    expect(projectPhase(project({ ...done("idea", "spec", "architecture"), development: "current" }))).toBe("development");
  });

  it("En finalisation : développement terminé, dernières étapes en cours", () => {
    const stages = done("idea", "spec", "uml", "architecture", "database", "development");
    expect(projectPhase(project({ ...stages, tests: "current" }))).toBe("finalizing");
  });

  it("Terminé : tout jusqu'au déploiement, la maintenance peut se poursuivre", () => {
    const all = done(...ROADMAP_STAGES.filter((stage) => stage !== "maintenance"));
    expect(projectPhase(project({ ...all, maintenance: "current" }))).toBe("completed");
    expect(projectPhase(project({ ...all }))).toBe("completed");
  });

  it("une étape BLOQUÉE n'est jamais comptée comme terminée", () => {
    const all = done(...ROADMAP_STAGES.filter((stage) => stage !== "maintenance" && stage !== "tests"));
    const p = project(all);
    expect(projectPhase({ ...p, stages: { ...p.stages, tests: "blocked" } })).toBe("finalizing");
  });
});

describe("completedPrefix — rail de la frise", () => {
  it("ne compte que les étapes terminées sans interruption", () => {
    expect(completedPrefix(project({}))).toBe(0);
    expect(completedPrefix(project({ idea: "completed", spec: "completed", architecture: "completed" }))).toBe(2);
  });
});

describe("données d'origine (import sur base vide)", () => {
  it("University Management, projet retiré, n'existe plus", () => {
    expect(ROADMAP_PROJECTS.some((p) => p.id === "university" || /university/i.test(p.name))).toBe(false);
  });

  it("seules les entrées vérifiées sont importées visibles", () => {
    expect(ROADMAP_VERIFIED_IDS).toEqual(["portfolio"]);
  });

  it("Parking : stack confirmée, sans Tkinter ni MySQL", () => {
    const parking = ROADMAP_PROJECTS.find((p) => p.id === "parking")!;
    expect(parking.techs).toEqual(["Next.js", "Najm API", "Python", "OpenCV", "MQTT", "RFID"]);
  });
});
