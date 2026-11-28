/**
 * ═══════════════════════════════════════════════════════════════════════════
 *  LIMITATION DE DÉBIT — contrats
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * Ce dossier ne contient que de la logique pure, sans `server-only` ni lecture
 * de l'environnement : il est entièrement testable par Vitest. Le câblage
 * (choix du stockage selon les variables d'environnement) vit dans
 * `src/server/rate-limit.ts`.
 *
 * Algorithme : fenêtre FIXE, identique à l'implémentation d'origine — le
 * premier appel ouvre une fenêtre de `windowSeconds`, les suivants
 * incrémentent le compteur, et la clé expire d'elle-même à la fin de la
 * fenêtre.
 */

/** Une règle de limitation : « `limit` appels par tranche de `windowSeconds` ». */
export type RateLimitPolicy = {
  /**
   * Préfixe de clé. Deux politiques de noms différents ne partagent JAMAIS de
   * compteur : la connexion et le formulaire de contact sont isolés.
   */
  readonly name: string;
  readonly limit: number;
  readonly windowSeconds: number;
  /**
   * Limite appliquée en mode DÉGRADÉ (compteurs non partagés entre
   * instances). Plus stricte que `limit`. Absente : `limit` s'applique.
   */
  readonly degradedLimit?: number;
};

export type RateLimitResult = {
  success: boolean;
  remaining: number;
  /** Secondes avant la réinitialisation du compteur (0 si l'appel est autorisé et la fenêtre neuve). */
  retryAfter: number;
  /**
   * Vrai si le stockage principal était indisponible et que la décision a été
   * prise par le stockage de repli (mémoire locale). La protection reste
   * active, mais limitée à l'instance courante.
   */
  degraded: boolean;
};

/** Résultat brut d'une incrémentation atomique. */
export type IncrementResult = {
  /** Valeur du compteur APRÈS incrémentation. */
  count: number;
  /** Millisecondes restantes avant expiration de la clé. */
  resetInMs: number;
};

/**
 * Stockage de compteurs.
 *
 * `increment` DOIT être atomique : deux appels simultanés sur la même clé ne
 * peuvent pas lire la même valeur. C'est ce qui rend la limite exacte sous
 * accès concurrents, y compris entre plusieurs instances serverless.
 */
export interface RateLimitStore {
  readonly name: string;
  increment(key: string, windowMs: number): Promise<IncrementResult>;
  reset(key: string): Promise<void>;
}
