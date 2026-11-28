import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Test d'intégration de l'action de contact.
 *
 * Seules les frontières sont simulées : la base (Prisma), les en-têtes de
 * requête, `after()` et l'envoi d'email. La validation Zod, le honeypot, la
 * limitation de débit (stockage mémoire réel) et l'ordre « enregistrer puis
 * notifier » sont ceux du code de production. Aucun email réel n'est envoyé.
 */

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  notify: vi.fn(),
  afterTasks: [] as (() => unknown)[],
  ip: "203.0.113.10",
}));

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "x-forwarded-for": mocks.ip, "user-agent": "vitest" }),
}));
vi.mock("next/server", () => ({
  after: (task: () => unknown) => {
    mocks.afterTasks.push(task);
  },
}));
vi.mock("@/server/db", () => ({ db: { contactMessage: { create: mocks.create } } }));
vi.mock("@/server/notifications", () => ({ notifyNewContactMessage: mocks.notify }));
vi.mock("@/lib/env", () => ({
  env: { AUTH_SECRET: "test-secret-at-least-16-chars", NODE_ENV: "test", RATE_LIMIT_FAIL_CLOSED: [] },
}));

const { sendContactMessage } = await import("@/server/actions/contact.actions");

function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

const VALID = {
  locale: "fr",
  name: "Amina Benali",
  email: "amina@example.com",
  subject: "Mission",
  message: "Bonjour, je souhaite discuter d'un projet avec vous.",
  website: "",
};

const IDLE = { status: "idle" as const };

async function flushAfter() {
  const tasks = mocks.afterTasks.splice(0);
  await Promise.all(tasks.map((task) => task()));
}

let ipCounter = 0;

beforeEach(() => {
  mocks.create.mockReset();
  mocks.notify.mockReset();
  mocks.afterTasks.length = 0;
  // Une IP par test : les compteurs de limitation ne se mélangent pas.
  mocks.ip = `198.51.100.${++ipCounter}`;
  mocks.create.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
    id: "msg_1",
    createdAt: new Date(),
    ...data,
  }));
});

describe("sendContactMessage", () => {
  it("enregistre le message PUIS planifie la notification", async () => {
    const result = await sendContactMessage(IDLE, form(VALID));

    expect(result.status).toBe("success");
    expect(mocks.create).toHaveBeenCalledTimes(1);
    expect(mocks.notify).not.toHaveBeenCalled(); // pas avant la réponse

    await flushAfter();
    expect(mocks.notify).toHaveBeenCalledTimes(1);
    expect(mocks.notify).toHaveBeenCalledWith(
      expect.objectContaining({ id: "msg_1", email: "amina@example.com", name: "Amina Benali" }),
    );
  });

  it("une panne d'email n'affecte ni le message ni la réponse au visiteur", async () => {
    mocks.notify.mockRejectedValue(new Error("Resend down"));

    const result = await sendContactMessage(IDLE, form(VALID));
    expect(result.status).toBe("success");
    expect(mocks.create).toHaveBeenCalledTimes(1);
    await expect(flushAfter()).rejects.toThrow("Resend down"); // isolé dans after()
  });

  it("ne notifie pas si l'enregistrement échoue", async () => {
    mocks.create.mockRejectedValue(new Error("db down"));
    vi.spyOn(console, "error").mockImplementation(() => {});

    const result = await sendContactMessage(IDLE, form(VALID));
    expect(result.status).toBe("error");
    expect(mocks.afterTasks).toHaveLength(0);
  });

  it("rejette un message invalide sans toucher à la base", async () => {
    const result = await sendContactMessage(IDLE, form({ ...VALID, email: "pas-un-email", message: "court" }));
    expect(result.status).toBe("error");
    expect(result.fieldErrors).toHaveProperty("email");
    expect(result.fieldErrors).toHaveProperty("message");
    expect(mocks.create).not.toHaveBeenCalled();
    expect(mocks.afterTasks).toHaveLength(0);
  });

  it("honeypot rempli : succès apparent, rien d'enregistré, rien d'envoyé", async () => {
    const result = await sendContactMessage(IDLE, form({ ...VALID, website: "http://spam.example" }));
    expect(result.status).toBe("success");
    expect(mocks.create).not.toHaveBeenCalled();
    expect(mocks.afterTasks).toHaveLength(0);
  });

  it("limite à 3 envois par heure et par IP", async () => {
    const statuses = [];
    for (let i = 0; i < 4; i++) statuses.push((await sendContactMessage(IDLE, form(VALID))).status);
    expect(statuses).toEqual(["success", "success", "success", "error"]);
    expect(mocks.create).toHaveBeenCalledTimes(3);
  });

  it("ne conserve pas l'IP en clair", async () => {
    await sendContactMessage(IDLE, form(VALID));
    const data = mocks.create.mock.calls[0]?.[0]?.data as Record<string, unknown>;
    expect(JSON.stringify(data)).not.toContain(mocks.ip);
    expect(data["ipHash"]).toMatch(/^[0-9a-f]{32}$/);
  });
});
