import { describe, expect, it, vi } from "vitest";

import { INCREMENT_SCRIPT, UpstashRateLimitStore } from "@/lib/rate-limit/upstash-store";

function storeWith(response: () => Promise<Response> | Response) {
  const fetchImpl = vi.fn(async () => response());
  const store = new UpstashRateLimitStore({
    url: "https://eu1-example.upstash.io/",
    token: "super-secret-token",
    fetch: fetchImpl as unknown as typeof fetch,
  });
  return { store, fetchImpl };
}

describe("UpstashRateLimitStore — contrat HTTP", () => {
  it("envoie un EVAL atomique, authentifié, sans cache", async () => {
    const { store, fetchImpl } = storeWith(() => Response.json({ result: [1, 300000] }));

    await expect(store.increment("rl:login:abc", 300000)).resolves.toEqual({
      count: 1,
      resetInMs: 300000,
    });

    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://eu1-example.upstash.io");
    expect(init.method).toBe("POST");
    expect(new Headers(init.headers).get("authorization")).toBe("Bearer super-secret-token");
    expect(init.cache).toBe("no-store");
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(JSON.parse(String(init.body))).toEqual(["EVAL", INCREMENT_SCRIPT, "1", "rl:login:abc", "300000"]);
  });

  it("le script pose toujours une expiration", () => {
    expect(INCREMENT_SCRIPT).toContain("INCR");
    expect(INCREMENT_SCRIPT).toContain("PEXPIRE");
    expect(INCREMENT_SCRIPT).toMatch(/if ttl < 0/);
  });

  it("supprime la clé sur reset", async () => {
    const { store, fetchImpl } = storeWith(() => Response.json({ result: 1 }));
    await store.reset("rl:login:abc");
    const [, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toEqual(["DEL", "rl:login:abc"]);
  });
});

describe("UpstashRateLimitStore — pannes", () => {
  const cases: [string, () => Promise<Response> | Response, RegExp][] = [
    ["HTTP 500", () => new Response("boom", { status: 500 }), /HTTP 500/],
    ["erreur Redis", () => Response.json({ error: "WRONGPASS invalid" }), /refusé/],
    ["réponse illisible", () => new Response("<html>", { status: 200 }), /illisible/],
    ["forme inattendue", () => Response.json({ result: "OK" }), /inattendue/],
    ["valeurs non numériques", () => Response.json({ result: ["a", "b"] }), /non numérique/],
    ["réseau coupé", () => Promise.reject(new TypeError("fetch failed")), /injoignable \(TypeError\)/],
  ];

  for (const [label, response, message] of cases) {
    it(`lève une erreur explicite : ${label}`, async () => {
      const { store } = storeWith(response);
      await expect(store.increment("k", 1000)).rejects.toThrow(message);
    });
  }

  it("ne divulgue jamais le jeton dans un message d'erreur", async () => {
    const { store } = storeWith(() =>
      Promise.reject(new Error("failed with Bearer super-secret-token")),
    );
    const error = await store.increment("k", 1000).catch((e: Error) => e);
    expect(String(error)).not.toContain("super-secret-token");
  });

  it("abandonne une requête trop lente (délai dépassé)", async () => {
    const fetchImpl = vi.fn(
      (_url: string, init: RequestInit) =>
        new Promise<Response>((_, reject) => {
          init.signal?.addEventListener("abort", () => reject(init.signal?.reason));
        }),
    );
    const store = new UpstashRateLimitStore({
      url: "https://x.upstash.io",
      token: "t",
      timeoutMs: 20,
      fetch: fetchImpl as unknown as typeof fetch,
    });
    await expect(store.increment("k", 1000)).rejects.toThrow(/injoignable \(TimeoutError\)/);
  });
});
