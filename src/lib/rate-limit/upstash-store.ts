import type { IncrementResult, RateLimitStore } from "./types";

/**
 * Stockage distribué — Redis Upstash, via son API REST.
 *
 * ── Pourquoi l'API REST et pas un client Redis ───────────────────────────
 *
 * Une fonction serverless Vercel ne garde pas de connexion TCP ouverte d'un
 * appel à l'autre. L'API HTTP d'Upstash est conçue pour ce cas, et un simple
 * `fetch` suffit : AUCUNE dépendance ajoutée au projet.
 *
 * ── Atomicité ─────────────────────────────────────────────────────────────
 *
 * Le compteur et son expiration sont posés par UN script Lua (`EVAL`), que
 * Redis exécute de façon atomique : deux instances qui appellent en même
 * temps obtiennent des valeurs distinctes, et une clé ne peut jamais rester
 * sans expiration (ce qui bloquerait un visiteur indéfiniment).
 *
 * ── Confidentialité ───────────────────────────────────────────────────────
 *
 * Le jeton n'apparaît dans AUCUN message d'erreur. Les clés reçues ici sont
 * déjà des empreintes HMAC — aucune adresse IP n'est envoyée à Upstash.
 */

/**
 * INCR, puis pose l'expiration si la clé n'en a pas (premier appel de la
 * fenêtre, ou clé orpheline). Rend `{ compteur, ms restantes }`.
 */
export const INCREMENT_SCRIPT = [
  "local count = redis.call('INCR', KEYS[1])",
  "local ttl = redis.call('PTTL', KEYS[1])",
  "if ttl < 0 then",
  "  redis.call('PEXPIRE', KEYS[1], ARGV[1])",
  "  ttl = tonumber(ARGV[1])",
  "end",
  "return {count, ttl}",
].join("\n");

export type UpstashStoreOptions = {
  url: string;
  token: string;
  /** Délai maximal d'une requête, au-delà duquel le stockage est jugé indisponible. */
  timeoutMs?: number;
  /** Injectable pour les tests — jamais de vrai réseau dans Vitest. */
  fetch?: typeof fetch;
};

export class UpstashRateLimitStore implements RateLimitStore {
  readonly name = "upstash";

  private readonly url: string;
  private readonly token: string;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;

  constructor(options: UpstashStoreOptions) {
    this.url = options.url.replace(/\/+$/, "");
    this.token = options.token;
    this.timeoutMs = options.timeoutMs ?? 1500;
    this.fetchImpl = options.fetch ?? fetch;
  }

  async increment(key: string, windowMs: number): Promise<IncrementResult> {
    const result = await this.command(["EVAL", INCREMENT_SCRIPT, "1", key, String(windowMs)]);

    if (!Array.isArray(result) || result.length !== 2) {
      throw new Error("Réponse Upstash inattendue pour l'incrémentation.");
    }

    const count = Number(result[0]);
    const resetInMs = Number(result[1]);

    if (!Number.isFinite(count) || !Number.isFinite(resetInMs)) {
      throw new Error("Réponse Upstash non numérique pour l'incrémentation.");
    }

    return { count, resetInMs: Math.max(0, resetInMs) };
  }

  async reset(key: string): Promise<void> {
    await this.command(["DEL", key]);
  }

  private async command(args: string[]): Promise<unknown> {
    let response: Response;
    try {
      response = await this.fetchImpl(this.url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(args),
        cache: "no-store",
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error) {
      // Le message d'origine (réseau, délai dépassé) ne contient ni l'URL
      // complète ni le jeton — seul son nom est repris.
      const reason = error instanceof Error ? error.name : "erreur inconnue";
      throw new Error(`Upstash injoignable (${reason}).`);
    }

    if (!response.ok) {
      throw new Error(`Upstash a répondu HTTP ${response.status}.`);
    }

    const payload = (await response.json().catch(() => null)) as
      | { result?: unknown; error?: string }
      | null;

    if (!payload || typeof payload !== "object") {
      throw new Error("Réponse Upstash illisible.");
    }
    if (payload.error) {
      throw new Error(`Upstash a refusé la commande : ${payload.error}`);
    }

    return payload.result;
  }
}
