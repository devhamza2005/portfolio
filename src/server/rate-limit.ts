import "server-only";

import { env } from "@/lib/env";
import { createRateLimiter } from "@/lib/rate-limit/limiter";
import { MemoryRateLimitStore } from "@/lib/rate-limit/memory-store";
import type { RateLimitPolicy, RateLimitResult } from "@/lib/rate-limit/types";
import { UpstashRateLimitStore } from "@/lib/rate-limit/upstash-store";

/**
 * ═══════════════════════════════════════════════════════════════════════════
 *  LIMITATION DE DÉBIT — câblage serveur
 * ═══════════════════════════════════════════════════════════════════════════
 *
 *  • Upstash configuré  → compteurs partagés par TOUTES les instances Vercel.
 *      Panne : disjoncteur de 30 s, repli sur la mémoire locale en mode
 *      DÉGRADÉ (limites réduites), alerte une fois par fenêtre — ou refus net
 *      pour les politiques listées dans RATE_LIMIT_FAIL_CLOSED.
 *  • Upstash absent, en développement → mémoire locale, limites nominales.
 *  • Upstash absent, en PRODUCTION → mémoire locale en mode DÉGRADÉ
 *      permanent (limites réduites), avec un avertissement unique : chaque
 *      instance serverless compte seule, la limite nominale y serait N fois
 *      trop permissive.
 *
 * Limites nominales — celles d'origine, inchangées : connexion 5 / 5 min,
 * contact 3 / heure. Limites dégradées : connexion 3, contact 2.
 */

/** Connexion au back-office : 5 tentatives par tranche de 5 minutes et par IP. */
export const LOGIN_POLICY: RateLimitPolicy = {
  name: "login",
  limit: 5,
  windowSeconds: 300,
  degradedLimit: 3,
};

/** Formulaire de contact : 3 envois par heure et par IP. */
export const CONTACT_POLICY: RateLimitPolicy = {
  name: "contact",
  limit: 3,
  windowSeconds: 3600,
  degradedLimit: 2,
};

const upstashUrl = env.UPSTASH_REDIS_REST_URL || env.KV_REST_API_URL || "";
const upstashToken = env.UPSTASH_REDIS_REST_TOKEN || env.KV_REST_API_TOKEN || "";

export const isDistributedRateLimitConfigured = Boolean(upstashUrl && upstashToken);

const memory = new MemoryRateLimitStore();

const limiter = createRateLimiter({
  store: isDistributedRateLimitConfigured
    ? new UpstashRateLimitStore({ url: upstashUrl, token: upstashToken })
    : memory,
  fallback: isDistributedRateLimitConfigured ? memory : undefined,
  secret: env.AUTH_SECRET,
  primaryDegraded: !isDistributedRateLimitConfigured && env.NODE_ENV === "production",
  failClosed: (policy) => env.RATE_LIMIT_FAIL_CLOSED.includes(policy.name),
  onStoreError(error, storeName) {
    // Jamais silencieux : une alerte à chaque ouverture du disjoncteur (30 s).
    const reason = error instanceof Error ? error.message : String(error);
    console.error(
      `[rate-limit] stockage « ${storeName} » indisponible — mode dégradé pendant 30 s ` +
        `(mémoire locale, limites réduites${
          env.RATE_LIMIT_FAIL_CLOSED.length ? `, refus pour : ${env.RATE_LIMIT_FAIL_CLOSED.join(", ")}` : ""
        }) : ${reason}`,
    );
  },
});

let warnedAboutMemory = false;

function warnIfMemoryInProduction() {
  if (warnedAboutMemory || isDistributedRateLimitConfigured) return;
  if (env.NODE_ENV !== "production") return;
  warnedAboutMemory = true;
  console.warn(
    "[rate-limit] Aucun stockage distribué configuré (UPSTASH_REDIS_REST_URL / _TOKEN) : " +
      "mode dégradé permanent — compteurs par instance serverless, limites réduites " +
      "(connexion 3 / 5 min, contact 2 / h).",
  );
}

export async function consumeRateLimit(
  policy: RateLimitPolicy,
  identifier: string,
): Promise<RateLimitResult> {
  warnIfMemoryInProduction();
  return limiter.consume(policy, identifier);
}

export async function resetRateLimit(policy: RateLimitPolicy, identifier: string): Promise<void> {
  await limiter.reset(policy, identifier);
}
