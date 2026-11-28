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
 *  • Upstash configuré  → compteurs partagés par TOUTES les instances Vercel ;
 *                         mémoire locale en repli si Upstash tombe.
 *  • Upstash absent     → mémoire locale (comportement d'origine), avec un
 *                         avertissement unique en production.
 *
 * Les politiques ci-dessous sont les limites d'origine du projet, inchangées.
 */

/** Connexion au back-office : 5 tentatives par tranche de 5 minutes et par IP. */
export const LOGIN_POLICY: RateLimitPolicy = { name: "login", limit: 5, windowSeconds: 300 };

/** Formulaire de contact : 3 envois par heure et par IP. */
export const CONTACT_POLICY: RateLimitPolicy = { name: "contact", limit: 3, windowSeconds: 3600 };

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
  onStoreError(error, storeName) {
    // Jamais silencieux : chaque décision prise en mode dégradé est journalisée.
    const reason = error instanceof Error ? error.message : String(error);
    console.error(
      `[rate-limit] stockage « ${storeName} » indisponible — repli sur la mémoire locale ` +
        `(protection limitée à cette instance) : ${reason}`,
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
      "les limites s'appliquent par instance serverless, pas globalement.",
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
