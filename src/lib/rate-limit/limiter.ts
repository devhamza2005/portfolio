import { createHmac } from "node:crypto";

import type { RateLimitPolicy, RateLimitResult, RateLimitStore } from "./types";

/**
 * Limiteur : applique une politique sur un stockage, avec repli explicite.
 *
 * ── Mode dégradé ──────────────────────────────────────────────────────────
 *
 * Le limiteur est « dégradé » quand ses compteurs ne sont plus partagés
 * entre instances :
 *   • le stockage distribué est injoignable (panne Upstash) ;
 *   • ou il n'existe pas et l'application tourne en production
 *     (`primaryDegraded`), où chaque instance serverless compte pour soi.
 *
 * En mode dégradé, la politique applique `degradedLimit` (plus strict) au
 * lieu de `limit` : N instances indépendantes laissent passer jusqu'à N fois
 * la limite, on réduit donc la part de chacune. Une politique marquée
 * « fermée » (`failClosed`) refuse purement et simplement pendant la panne.
 *
 * ── Disjoncteur ───────────────────────────────────────────────────────────
 *
 * Après un échec du stockage, celui-ci n'est plus interrogé pendant
 * `breakerMs` : une panne d'Upstash n'ajoute pas un délai d'attente à chaque
 * requête (ce qui ferait de la panne un levier de déni de service), et le
 * journal reçoit UNE alerte par fenêtre au lieu d'une par requête.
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
  /** Appelé quand le stockage échoue (une fois par ouverture du disjoncteur). */
  onStoreError?: (error: unknown, storeName: string) => void;
  /**
   * Vrai si `store` lui-même n'est pas partagé entre instances (mémoire en
   * production) : toutes les décisions sont alors prises en mode dégradé.
   */
  primaryDegraded?: boolean;
  /** Politiques qui REFUSENT pendant une panne du stockage, au lieu de se replier. */
  failClosed?: (policy: RateLimitPolicy) => boolean;
  /** Durée pendant laquelle un stockage en échec n'est plus interrogé. */
  breakerMs?: number;
  now?: () => number;
};

export type RateLimiter = {
  consume(policy: RateLimitPolicy, identifier: string): Promise<RateLimitResult>;
  reset(policy: RateLimitPolicy, identifier: string): Promise<void>;
  /** Clé effectivement stockée — exposée pour les tests. */
  keyFor(policy: RateLimitPolicy, identifier: string): string;
};

export function createRateLimiter(options: RateLimiterOptions): RateLimiter {
  const {
    store,
    fallback,
    secret,
    onStoreError,
    primaryDegraded = false,
    failClosed = () => false,
    breakerMs = 30_000,
    now = Date.now,
  } = options;

  if (secret.length < 16) {
    throw new Error("Le secret du limiteur doit faire au moins 16 caractères.");
  }

  /** Instant jusqu'auquel le stockage principal est considéré hors service. */
  let openUntil = 0;

  function keyFor(policy: RateLimitPolicy, identifier: string): string {
    const digest = createHmac("sha256", secret).update(identifier).digest("hex").slice(0, 32);
    return `rl:${policy.name}:${digest}`;
  }

  function trip(error: unknown) {
    openUntil = now() + breakerMs;
    onStoreError?.(error, store.name);
  }

  async function consume(policy: RateLimitPolicy, identifier: string): Promise<RateLimitResult> {
    const key = keyFor(policy, identifier);
    const windowMs = policy.windowSeconds * 1000;

    let outcome;
    let primaryDown = false;

    if (fallback && now() < openUntil) {
      primaryDown = true;
    } else {
      try {
        outcome = await store.increment(key, windowMs);
      } catch (error) {
        if (!fallback) throw error;
        trip(error);
        primaryDown = true;
      }
    }

    if (primaryDown) {
      if (failClosed(policy)) {
        return {
          success: false,
          remaining: 0,
          retryAfter: Math.max(1, Math.ceil((openUntil - now()) / 1000)),
          degraded: true,
        };
      }
      outcome = await fallback!.increment(key, windowMs);
    }

    const degraded = primaryDown || primaryDegraded;
    const limit = degraded ? (policy.degradedLimit ?? policy.limit) : policy.limit;
    const retryAfter = Math.ceil(outcome!.resetInMs / 1000);

    if (outcome!.count > limit) {
      return { success: false, remaining: 0, retryAfter, degraded };
    }

    return {
      success: true,
      remaining: limit - outcome!.count,
      retryAfter: outcome!.count === 1 ? 0 : retryAfter,
      degraded,
    };
  }

  async function reset(policy: RateLimitPolicy, identifier: string): Promise<void> {
    const key = keyFor(policy, identifier);
    if (!(fallback && now() < openUntil)) {
      try {
        await store.reset(key);
      } catch (error) {
        if (!fallback) throw error;
        trip(error);
      }
    }
    // Le repli a pu compter pendant une panne : il est remis à zéro aussi.
    await fallback?.reset(key);
  }

  return { consume, reset, keyFor };
}
