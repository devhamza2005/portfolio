import type { IncrementResult, RateLimitStore } from "./types";

/**
 * Stockage en mémoire — portée : UNE instance de serveur.
 *
 * C'est l'implémentation d'origine du projet, conservée telle quelle pour :
 *  • le développement local et les tests, où aucun Redis n'est nécessaire ;
 *  • le repli lorsque le stockage distribué est indisponible.
 *
 * L'incrémentation est synchrone : JavaScript étant mono-thread, deux appels
 * concurrents ne peuvent pas s'entrelacer — elle est donc atomique par nature.
 */

type Bucket = { count: number; resetAt: number };

export class MemoryRateLimitStore implements RateLimitStore {
  readonly name = "memory";

  private readonly buckets = new Map<string, Bucket>();

  constructor(
    private readonly now: () => number = Date.now,
    /** Seuil au-delà duquel les compteurs expirés sont purgés. */
    private readonly sweepThreshold = 500,
    /**
     * Plafond absolu de compteurs. Sans lui, un flot d'identifiants distincts
     * (rotation d'adresses) ferait croître la Map sans limite tant que les
     * fenêtres n'ont pas expiré. Au-delà, les plus anciens sont évincés.
     */
    private readonly maxEntries = 10_000,
  ) {}

  async increment(key: string, windowMs: number): Promise<IncrementResult> {
    const now = this.now();
    this.sweep(now);

    const existing = this.buckets.get(key);

    if (!existing || existing.resetAt <= now) {
      if (!existing) this.evictIfFull();
      this.buckets.set(key, { count: 1, resetAt: now + windowMs });
      return { count: 1, resetInMs: windowMs };
    }

    existing.count += 1;
    return { count: existing.count, resetInMs: existing.resetAt - now };
  }

  async reset(key: string): Promise<void> {
    this.buckets.delete(key);
  }

  /** Nombre de compteurs conservés — exposé pour les tests de purge. */
  get size(): number {
    return this.buckets.size;
  }

  /** Une Map conserve l'ordre d'insertion : la première clé est la plus ancienne. */
  private evictIfFull() {
    while (this.buckets.size >= this.maxEntries) {
      const oldest = this.buckets.keys().next().value;
      if (oldest === undefined) return;
      this.buckets.delete(oldest);
    }
  }

  /** Purge des compteurs expirés — évite que la Map ne grossisse sans fin. */
  private sweep(now: number) {
    if (this.buckets.size < this.sweepThreshold) return;
    for (const [key, bucket] of this.buckets) {
      if (bucket.resetAt <= now) this.buckets.delete(key);
    }
  }
}
