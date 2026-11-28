import { describe, expect, it, vi } from "vitest";

import { createRateLimiter } from "@/lib/rate-limit/limiter";
import { MemoryRateLimitStore } from "@/lib/rate-limit/memory-store";
import type { RateLimitPolicy, RateLimitStore } from "@/lib/rate-limit/types";
import { UpstashRateLimitStore } from "@/lib/rate-limit/upstash-store";

const SECRET = "test-secret-at-least-16-chars";
const LOGIN: RateLimitPolicy = { name: "login", limit: 5, windowSeconds: 300 };
const CONTACT: RateLimitPolicy = { name: "contact", limit: 3, windowSeconds: 3600 };

/** Horloge manipulable, partagée par le stockage mémoire. */
function clock(start = 1_000_000) {
  let now = start;
  return { now: () => now, advance: (ms: number) => (now += ms) };
}

/**
 * Faux Redis exposé par HTTP, avec la sémantique du script Lua du projet.
 *
 * Il sert à simuler PLUSIEURS instances serverless qui partagent le même
 * stockage : chaque `UpstashRateLimitStore` est indépendant, seul ce faux
 * serveur est commun — exactement la situation sur Vercel.
 */
function fakeUpstash(time: { now: () => number }) {
  const data = new Map<string, { count: number; expiresAt: number }>();
  const requests: { url: string; auth: string | null; body: string[] }[] = [];

  const fetchImpl = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body)) as string[];
    const auth = new Headers(init?.headers).get("authorization");
    requests.push({ url: String(url), auth, body });

    if (auth !== "Bearer good-token") {
      return new Response(JSON.stringify({ error: "WRONGPASS" }), { status: 401 });
    }

    const [command, , , key = "", arg = "0"] = body;
    const now = time.now();
    const existing = data.get(key);
    const live = existing && existing.expiresAt > now ? existing : undefined;

    if (command === "EVAL") {
      const entry = live ?? { count: 0, expiresAt: now + Number(arg) };
      entry.count += 1;
      data.set(key, entry);
      return Response.json({ result: [entry.count, entry.expiresAt - now] });
    }
    if (command === "DEL") {
      const removed = data.delete(body[1] ?? "") ? 1 : 0;
      return Response.json({ result: removed });
    }
    return Response.json({ error: "ERR unknown command" });
  });

  return { fetchImpl: fetchImpl as unknown as typeof fetch, requests, data };
}

describe("limiteur — règles de base (stockage mémoire)", () => {
  it("autorise jusqu'à la limite puis refuse", async () => {
    const limiter = createRateLimiter({ store: new MemoryRateLimitStore(), secret: SECRET });

    const results = [];
    for (let i = 0; i < 6; i++) results.push(await limiter.consume(LOGIN, "1.2.3.4"));

    expect(results.slice(0, 5).every((r) => r.success)).toBe(true);
    expect(results.map((r) => r.remaining)).toEqual([4, 3, 2, 1, 0, 0]);
    expect(results[5]).toMatchObject({ success: false, remaining: 0, degraded: false });
    expect(results[5]?.retryAfter).toBe(300);
  });

  it("respecte la limite du contact : 3 par heure", async () => {
    const limiter = createRateLimiter({ store: new MemoryRateLimitStore(), secret: SECRET });
    const ok = [];
    for (let i = 0; i < 4; i++) ok.push((await limiter.consume(CONTACT, "ip")).success);
    expect(ok).toEqual([true, true, true, false]);
  });

  it("rouvre la fenêtre une fois le compteur expiré", async () => {
    const time = clock();
    const limiter = createRateLimiter({ store: new MemoryRateLimitStore(time.now), secret: SECRET });

    for (let i = 0; i < 6; i++) await limiter.consume(LOGIN, "ip");
    expect((await limiter.consume(LOGIN, "ip")).success).toBe(false);

    time.advance(299_000);
    const almost = await limiter.consume(LOGIN, "ip");
    expect(almost.success).toBe(false);
    expect(almost.retryAfter).toBe(1);

    time.advance(1_000);
    expect(await limiter.consume(LOGIN, "ip")).toMatchObject({ success: true, remaining: 4 });
  });

  it("isole les utilisateurs entre eux", async () => {
    const limiter = createRateLimiter({ store: new MemoryRateLimitStore(), secret: SECRET });
    for (let i = 0; i < 5; i++) await limiter.consume(LOGIN, "attaquant");
    expect((await limiter.consume(LOGIN, "attaquant")).success).toBe(false);
    expect((await limiter.consume(LOGIN, "visiteur")).success).toBe(true);
  });

  it("isole la connexion du formulaire de contact", async () => {
    const limiter = createRateLimiter({ store: new MemoryRateLimitStore(), secret: SECRET });
    for (let i = 0; i < 3; i++) await limiter.consume(CONTACT, "ip");
    expect((await limiter.consume(CONTACT, "ip")).success).toBe(false);
    expect((await limiter.consume(LOGIN, "ip")).success).toBe(true);
    expect(limiter.keyFor(LOGIN, "ip")).not.toBe(limiter.keyFor(CONTACT, "ip"));
  });

  it("remet le compteur à zéro après `reset` (connexion réussie)", async () => {
    const limiter = createRateLimiter({ store: new MemoryRateLimitStore(), secret: SECRET });
    for (let i = 0; i < 5; i++) await limiter.consume(LOGIN, "ip");
    await limiter.reset(LOGIN, "ip");
    expect(await limiter.consume(LOGIN, "ip")).toMatchObject({ success: true, remaining: 4 });
  });

  it("reste exact sous requêtes concurrentes", async () => {
    const limiter = createRateLimiter({ store: new MemoryRateLimitStore(), secret: SECRET });
    const results = await Promise.all(
      Array.from({ length: 25 }, () => limiter.consume(LOGIN, "rafale")),
    );
    expect(results.filter((r) => r.success)).toHaveLength(5);
  });

  it("refuse un secret trop court", () => {
    expect(() => createRateLimiter({ store: new MemoryRateLimitStore(), secret: "court" })).toThrow();
  });
});

describe("limiteur — confidentialité des clés", () => {
  it("ne stocke jamais l'adresse IP en clair, et dépend du secret", () => {
    const a = createRateLimiter({ store: new MemoryRateLimitStore(), secret: SECRET });
    const b = createRateLimiter({ store: new MemoryRateLimitStore(), secret: `${SECRET}-autre` });

    const key = a.keyFor(LOGIN, "203.0.113.42");
    expect(key).toMatch(/^rl:login:[0-9a-f]{32}$/);
    expect(key).not.toContain("203.0.113.42");
    expect(b.keyFor(LOGIN, "203.0.113.42")).not.toBe(key);
  });

  it("n'envoie à Upstash ni IP en clair ni secret du HMAC", async () => {
    const upstash = fakeUpstash(clock());
    const limiter = createRateLimiter({
      store: new UpstashRateLimitStore({ url: "https://x.upstash.io", token: "good-token", fetch: upstash.fetchImpl }),
      secret: SECRET,
    });
    await limiter.consume(LOGIN, "198.51.100.7");

    const sent = JSON.stringify(upstash.requests);
    expect(sent).not.toContain("198.51.100.7");
    expect(sent).not.toContain(SECRET);
  });
});

describe("limiteur — stockage distribué (plusieurs instances)", () => {
  it("partage la limite entre deux instances serverless", async () => {
    const time = clock();
    const upstash = fakeUpstash(time);
    const instance = () =>
      createRateLimiter({
        store: new UpstashRateLimitStore({ url: "https://x.upstash.io", token: "good-token", fetch: upstash.fetchImpl }),
        fallback: new MemoryRateLimitStore(time.now),
        secret: SECRET,
      });

    const a = instance();
    const b = instance();

    // 3 tentatives sur A, 2 sur B : la limite globale (5) est atteinte.
    for (let i = 0; i < 3; i++) expect((await a.consume(LOGIN, "ip")).success).toBe(true);
    for (let i = 0; i < 2; i++) expect((await b.consume(LOGIN, "ip")).success).toBe(true);

    // Avec un stockage par instance, ces deux appels auraient été acceptés.
    expect((await a.consume(LOGIN, "ip")).success).toBe(false);
    expect((await b.consume(LOGIN, "ip")).success).toBe(false);
  });

  it("reste exact sous rafale répartie sur plusieurs instances", async () => {
    const time = clock();
    const upstash = fakeUpstash(time);
    const instances = Array.from({ length: 4 }, () =>
      createRateLimiter({
        store: new UpstashRateLimitStore({ url: "https://x.upstash.io", token: "good-token", fetch: upstash.fetchImpl }),
        secret: SECRET,
      }),
    );
    const results = await Promise.all(
      Array.from({ length: 20 }, (_, i) => instances[i % 4]!.consume(CONTACT, "ip")),
    );
    expect(results.filter((r) => r.success)).toHaveLength(3);
  });
});

describe("limiteur — indisponibilité du stockage", () => {
  const broken: RateLimitStore = {
    name: "upstash",
    increment: () => Promise.reject(new Error("Upstash injoignable (TimeoutError).")),
    reset: () => Promise.reject(new Error("Upstash injoignable (TimeoutError).")),
  };

  it("bascule sur la mémoire, SIGNALE l'incident et protège toujours", async () => {
    const onStoreError = vi.fn();
    const limiter = createRateLimiter({
      store: broken,
      fallback: new MemoryRateLimitStore(),
      secret: SECRET,
      onStoreError,
    });

    const results = [];
    for (let i = 0; i < 6; i++) results.push(await limiter.consume(LOGIN, "ip"));

    // Sans `degradedLimit`, la limite nominale (5) s'applique.
    expect(results.slice(0, 5).every((r) => r.success && r.degraded)).toBe(true);
    // La protection n'est PAS désactivée par la panne.
    expect(results[5]).toMatchObject({ success: false, degraded: true });
    // Disjoncteur : une seule alerte, pas une par requête.
    expect(onStoreError).toHaveBeenCalledTimes(1);
    expect(onStoreError).toHaveBeenCalledWith(expect.any(Error), "upstash");
  });

  it("propage l'erreur si aucun repli n'est fourni", async () => {
    const limiter = createRateLimiter({ store: broken, secret: SECRET });
    await expect(limiter.consume(LOGIN, "ip")).rejects.toThrow(/injoignable/);
  });

  it("`reset` tolère la panne et nettoie le repli", async () => {
    const fallback = new MemoryRateLimitStore();
    const limiter = createRateLimiter({ store: broken, fallback, secret: SECRET, onStoreError: () => {} });
    await limiter.consume(LOGIN, "ip");
    expect(fallback.size).toBe(1);
    await expect(limiter.reset(LOGIN, "ip")).resolves.toBeUndefined();
    expect(fallback.size).toBe(0);
  });
});

describe("limiteur — repli sécurisé en production", () => {
  const STRICT_LOGIN: RateLimitPolicy = { name: "login", limit: 5, windowSeconds: 300, degradedLimit: 3 };

  function brokenStore() {
    const increment = vi.fn(() => Promise.reject(new Error("Upstash injoignable (TimeoutError).")));
    const store: RateLimitStore = { name: "upstash", increment, reset: () => Promise.resolve() };
    return { store, increment };
  }

  it("applique la limite DÉGRADÉE (plus stricte) pendant une panne", async () => {
    const { store } = brokenStore();
    const limiter = createRateLimiter({ store, fallback: new MemoryRateLimitStore(), secret: SECRET, onStoreError: () => {} });
    const ok = [];
    for (let i = 0; i < 4; i++) ok.push((await limiter.consume(STRICT_LOGIN, "ip")).success);
    expect(ok).toEqual([true, true, true, false]);
  });

  it("applique la limite nominale quand le stockage répond", async () => {
    const limiter = createRateLimiter({ store: new MemoryRateLimitStore(), secret: SECRET });
    const ok = [];
    for (let i = 0; i < 6; i++) ok.push((await limiter.consume(STRICT_LOGIN, "ip")).success);
    expect(ok).toEqual([true, true, true, true, true, false]);
  });

  it("mémoire seule en production (`primaryDegraded`) : limite dégradée en permanence", async () => {
    const limiter = createRateLimiter({ store: new MemoryRateLimitStore(), secret: SECRET, primaryDegraded: true });
    const results = [];
    for (let i = 0; i < 4; i++) results.push(await limiter.consume(STRICT_LOGIN, "ip"));
    expect(results.map((r) => r.success)).toEqual([true, true, true, false]);
    expect(results.every((r) => r.degraded)).toBe(true);
  });

  it("disjoncteur : le stockage en panne n'est plus interrogé pendant la fenêtre, puis l'est à nouveau", async () => {
    const time = clock();
    const { store, increment } = brokenStore();
    const onStoreError = vi.fn();
    const limiter = createRateLimiter({
      store,
      fallback: new MemoryRateLimitStore(time.now),
      secret: SECRET,
      onStoreError,
      breakerMs: 30_000,
      now: time.now,
    });

    await limiter.consume(STRICT_LOGIN, "a");
    await limiter.consume(STRICT_LOGIN, "b");
    await limiter.consume(STRICT_LOGIN, "c");
    expect(increment).toHaveBeenCalledTimes(1); // aucun délai d'attente ajouté ensuite

    time.advance(30_001);
    await limiter.consume(STRICT_LOGIN, "d");
    expect(increment).toHaveBeenCalledTimes(2);
    expect(onStoreError).toHaveBeenCalledTimes(2);
  });

  it("le stockage revenu, la limite nominale et le partage reprennent", async () => {
    const time = clock();
    let down = true;
    const healthy = new MemoryRateLimitStore(time.now);
    const store: RateLimitStore = {
      name: "upstash",
      increment: (key, ms) => (down ? Promise.reject(new Error("down")) : healthy.increment(key, ms)),
      reset: (key) => healthy.reset(key),
    };
    const limiter = createRateLimiter({
      store,
      fallback: new MemoryRateLimitStore(time.now),
      secret: SECRET,
      onStoreError: () => {},
      now: time.now,
    });

    expect((await limiter.consume(STRICT_LOGIN, "ip")).degraded).toBe(true);
    down = false;
    time.advance(30_001);
    expect((await limiter.consume(STRICT_LOGIN, "ip")).degraded).toBe(false);
  });

  it("politique fermée (`failClosed`) : refus net pendant la panne, sans repli", async () => {
    const { store } = brokenStore();
    const fallback = new MemoryRateLimitStore();
    const limiter = createRateLimiter({
      store,
      fallback,
      secret: SECRET,
      onStoreError: () => {},
      failClosed: (policy) => policy.name === "login",
    });

    const login = await limiter.consume(STRICT_LOGIN, "ip");
    expect(login).toMatchObject({ success: false, remaining: 0, degraded: true });
    expect(login.retryAfter).toBeGreaterThan(0);
    // Les autres politiques continuent de se replier.
    expect((await limiter.consume({ name: "contact", limit: 3, windowSeconds: 3600 }, "ip")).success).toBe(true);
  });
});

describe("MemoryRateLimitStore — plafond mémoire", () => {
  it("évince les plus anciens compteurs au-delà du plafond", async () => {
    const store = new MemoryRateLimitStore(Date.now, 500, 100);
    for (let i = 0; i < 250; i++) await store.increment(`k${i}`, 60_000);
    expect(store.size).toBe(100);
    // Les clés récentes sont conservées et continuent de compter.
    expect((await store.increment("k249", 60_000)).count).toBe(2);
    // Une clé ancienne a été évincée : elle repart de 1.
    expect((await store.increment("k0", 60_000)).count).toBe(1);
  });
});
