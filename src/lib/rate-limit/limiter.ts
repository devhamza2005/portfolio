import { createHmac } from "node:crypto";

import type { RateLimitPolicy, RateLimitResult, RateLimitStore } from "./types";

/**
 * Limiteur : applique une politique sur un stockage, avec repli explicite.
 *
 * ── Panne du stockage principal ───────────────────────────────────────────
 *
 * Si Redis ne répond pas, la décision est prise par le stockage de repli
 * (mémoire locale) et l'incident est SIGNALÉ via `onStoreError`. La
 * protection n'est donc jamais désactivée : elle se réduit à l'instance
 * courante, le temps de la panne — et le journal le dit.
 *
 * Refuser toutes les requêtes (« fail-closed ») aurait été l'autre option ;
 * elle a été écartée car une panne d'un service tiers bloquerait alors toute
 * connexion au back-office et tout message de contact.
 *
 * ── Clés ──────────────────────────────────────────────────────────────────
 *
 * `rl:<politique>:<HMAC-SHA256(secret, identifiant)>`. L'identifiant (une IP)
 * ne quitte jamais le serveur en clair ; le HMAC, à la différence d'un simple
 * SHA-256, ne peut pas être inversé en énumérant l'espace des adresses IPv4
 * sans connaître le secret.
 */

export type RateLimiterOptions = {
  store: RateLimitStore;
  /** Utilisé si `store` échoue. Omis : l'erreur du stockage est propagée. */
  fallback?: RateLimitStore;
  /** Secret du HMAC des clés (AUTH_SECRET côté serveur). */
  secret: string;
  onStoreError?: (error: unknown, storeName: string) => void;
};

export type RateLimiter = {
  consume(policy: RateLimitPolicy, identifier: string): Promise<RateLimitResult>;
  reset(policy: RateLimitPolicy, identifier: string): Promise<void>;
  /** Clé effectivement stockée — exposée pour les tests. */
  keyFor(policy: RateLimitPolicy, identifier: string): string;
};

export function createRateLimiter(options: RateLimiterOptions): RateLimiter {
  const { store, fallback, secret, onStoreError } = options;

  if (secret.length < 16) {
    throw new Error("Le secret du limiteur doit faire au moins 16 caractères.");
  }

  function keyFor(policy: RateLimitPolicy, identifier: string): string {
    const digest = createHmac("sha256", secret).update(identifier).digest("hex").slice(0, 32);
    return `rl:${policy.name}:${digest}`;
  }

  async function consume(policy: RateLimitPolicy, identifier: string): Promise<RateLimitResult> {
    const key = keyFor(policy, identifier);
    const windowMs = policy.windowSeconds * 1000;

    let degraded = false;
    let outcome;

    try {
      outcome = await store.increment(key, windowMs);
    } catch (error) {
      if (!fallback) throw error;
      onStoreError?.(error, store.name);
      degraded = true;
      outcome = await fallback.increment(key, windowMs);
    }

    const retryAfter = Math.ceil(outcome.resetInMs / 1000);

    if (outcome.count > policy.limit) {
      return { success: false, remaining: 0, retryAfter, degraded };
    }

    return {
      success: true,
      remaining: policy.limit - outcome.count,
      retryAfter: outcome.count === 1 ? 0 : retryAfter,
      degraded,
    };
  }

  async function reset(policy: RateLimitPolicy, identifier: string): Promise<void> {
    const key = keyFor(policy, identifier);
    try {
      await store.reset(key);
    } catch (error) {
      if (!fallback) throw error;
      onStoreError?.(error, store.name);
    }
    // Le repli a pu compter pendant une panne : il est remis à zéro aussi.
    await fallback?.reset(key);
  }

  return { consume, reset, keyFor };
}
