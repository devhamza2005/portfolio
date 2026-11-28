import { describe, expect, it } from "vitest";

import { planNestedSync } from "@/lib/nested-sync";

describe("planNestedSync — conservation des identifiants (traductions EN/AR)", () => {
  it("met à jour les lignes existantes au lieu de les recréer", () => {
    const plan = planNestedSync(["f1", "f2"], [
      { id: "f1", title: "Auth JWT" },
      { id: "f2", title: "Export PDF" },
    ]);
    expect(plan.updates).toEqual([
      { id: "f1", data: { title: "Auth JWT", order: 0 } },
      { id: "f2", data: { title: "Export PDF", order: 1 } },
    ]);
    expect(plan.creates).toEqual([]);
    expect(plan.deleteIds).toEqual([]);
  });

  it("réordonner conserve les identifiants et met à jour `order`", () => {
    const plan = planNestedSync(["f1", "f2"], [{ id: "f2" }, { id: "f1" }]);
    expect(plan.updates).toEqual([
      { id: "f2", data: { order: 0 } },
      { id: "f1", data: { order: 1 } },
    ]);
  });

  it("crée les nouvelles lignes, supprime les lignes retirées", () => {
    const plan = planNestedSync(["f1", "f2", "f3"], [{ id: "f2", title: "B" }, { title: "Nouvelle" }]);
    expect(plan.updates.map((u) => u.id)).toEqual(["f2"]);
    expect(plan.creates).toEqual([{ title: "Nouvelle", order: 1 }]);
    expect(plan.deleteIds).toEqual(["f1", "f3"]);
  });

  it("n'écrit jamais l'id dans les données (ni création ni mise à jour)", () => {
    const plan = planNestedSync(["f1"], [{ id: "f1", a: 1 }, { id: "inconnu", b: 2 }]);
    for (const update of plan.updates) expect(update.data).not.toHaveProperty("id");
    for (const create of plan.creates) expect(create).not.toHaveProperty("id");
  });

  it("un id étranger (autre parent, forgé) devient une création — jamais une mise à jour", () => {
    const plan = planNestedSync(["f1"], [{ id: "ligne-d-un-autre-projet", title: "X" }]);
    expect(plan.updates).toEqual([]);
    expect(plan.creates).toEqual([{ title: "X", order: 0 }]);
    expect(plan.deleteIds).toEqual(["f1"]);
  });

  it("un id envoyé deux fois n'est mis à jour qu'une fois", () => {
    const plan = planNestedSync(["f1"], [{ id: "f1", t: "a" }, { id: "f1", t: "b" }]);
    expect(plan.updates).toEqual([{ id: "f1", data: { t: "a", order: 0 } }]);
    expect(plan.creates).toEqual([{ t: "b", order: 1 }]);
  });

  it("liste vide : tout ce qui existait est supprimé", () => {
    expect(planNestedSync(["f1", "f2"], [])).toEqual({ updates: [], creates: [], deleteIds: ["f1", "f2"] });
  });

  it("parent neuf : tout est créé", () => {
    expect(planNestedSync([], [{ id: "x", t: 1 }]).creates).toEqual([{ t: 1, order: 0 }]);
  });
});
