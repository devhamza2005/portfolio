import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Régression — cache de la Roadmap lorsque la base est indisponible.
 *
 * Défaut corrigé : une erreur de base renvoyait la frise statique d'origine
 * (projets obsolètes, University Management compris) mise en cache avec
 * `cacheLife("max")`. Seules les frontières sont simulées : Prisma et les
 * fonctions de cache de Next.js (dont on enregistre les appels).
 */

const mocks = vi.hoisted(() => ({
  findMany: vi.fn(),
  cacheLife: vi.fn(),
  cacheTag: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ cacheLife: mocks.cacheLife, cacheTag: mocks.cacheTag }));
vi.mock("@/server/db", () => ({ db: { roadmapProject: { findMany: mocks.findMany } } }));

const { getRoadmapProjects } = await import("@/server/queries/roadmap");
const { ROADMAP_PROJECTS } = await import("@/config/roadmap");

const dbRow = {
  key: "parking-rfid",
  name: "Parking Management RFID",
  techs: ["Next.js"],
  project: { slug: "parking-management-rfid", published: true },
  stages: [{ stage: "idea", status: "COMPLETED", description: null, startedAt: null, completedAt: null }],
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("getRoadmapProjects", () => {
  it("lecture réussie : données de la base, cache longue durée invalidé par la balise « roadmap »", async () => {
    mocks.findMany.mockResolvedValue([dbRow]);
    const projects = await getRoadmapProjects();
    expect(projects?.map((project) => project.name)).toEqual(["Parking Management RFID"]);
    expect(mocks.cacheTag).toHaveBeenCalledWith("roadmap", "portfolio");
    expect(mocks.cacheLife).toHaveBeenCalledTimes(1);
    expect(mocks.cacheLife).toHaveBeenCalledWith("max");
  });

  it("base indisponible : `null` (section masquée), jamais la frise statique d'origine", async () => {
    mocks.findMany.mockRejectedValue(new Error("\nCan't reach database server at 127.0.0.1:5432"));
    const projects = await getRoadmapProjects();
    expect(projects).toBeNull();
    expect(projects).not.toBe(ROADMAP_PROJECTS);
  });

  it("base indisponible : résultat conservé brièvement, jamais avec cacheLife(\"max\")", async () => {
    mocks.findMany.mockRejectedValue(new Error("connection refused"));
    await getRoadmapProjects();
    expect(mocks.cacheLife).toHaveBeenCalledTimes(1);
    expect(mocks.cacheLife).toHaveBeenCalledWith("minutes");
    expect(mocks.cacheLife).not.toHaveBeenCalledWith("max");
    // La balise reste posée : une action du back-office invalide aussi ce résultat.
    expect(mocks.cacheTag).toHaveBeenCalledWith("roadmap", "portfolio");
  });

  it("retour de la base après une panne : les vraies données reviennent", async () => {
    mocks.findMany.mockRejectedValueOnce(new Error("connection refused")).mockResolvedValueOnce([dbRow]);
    expect(await getRoadmapProjects()).toBeNull();
    const recovered = await getRoadmapProjects();
    expect(recovered?.map((project) => project.id)).toEqual(["parking-rfid"]);
  });

  it("table vide : liste vide (section masquée) — plus aucun repli sur les données d'origine", async () => {
    mocks.findMany.mockResolvedValue([]);
    const projects = await getRoadmapProjects();
    expect(projects).toEqual([]);
    expect(mocks.cacheLife).toHaveBeenCalledWith("max");
  });

  it("aucun projet obsolète ne peut provenir du code (University Management…)", async () => {
    for (const failure of [new Error("down"), null]) {
      if (failure) mocks.findMany.mockRejectedValueOnce(failure);
      else mocks.findMany.mockResolvedValueOnce([]);
      const names = ((await getRoadmapProjects()) ?? []).map((project) => project.name);
      expect(names.some((name) => /university/i.test(name))).toBe(false);
    }
  });

  it("ne lit que les projets visibles, dans l'ordre du back-office", async () => {
    mocks.findMany.mockResolvedValue([]);
    await getRoadmapProjects();
    const query = mocks.findMany.mock.calls[0]?.[0];
    expect(query.where).toEqual({ visible: true });
    expect(query.orderBy).toEqual([{ order: "asc" }, { name: "asc" }]);
  });
});
