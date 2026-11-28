import { CredentialsSignin } from "next-auth";

/**
 * Connexion refusée par la limitation de débit.
 *
 * Levée dans `authorize()` — donc appliquée aux DEUX chemins de connexion :
 * le formulaire `/login` (Server Action) et l'endpoint Auth.js
 * `/api/auth/callback/credentials`, appelable directement. Auth.js propage
 * l'instance telle quelle jusqu'à `signIn()`, et l'ajoute en
 * `?code=rate_limited` quand il redirige.
 */
export class RateLimitedSignin extends CredentialsSignin {
  override code = "rate_limited";

  constructor(readonly retryAfter: number) {
    super();
  }
}

export function isRateLimitedSignin(error: unknown): error is RateLimitedSignin {
  return error instanceof CredentialsSignin && error.code === "rate_limited";
}
