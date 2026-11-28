/**
 * Destination de redirection INTERNE, ou la valeur de repli.
 *
 * Refuse tout ce qu'un navigateur pourrait interpréter comme une autre
 * origine :
 *  • une URL absolue (`https://…`) ou protocole-relative (`//evil.com`) ;
 *  • la variante à antislash (`/\evil.com`) : les navigateurs normalisent
 *    `\` en `/`, ce qui en fait un `//evil.com` déguisé ;
 *  • tout caractère de contrôle (tabulation, retour à la ligne), que les
 *    navigateurs suppriment avant d'analyser l'URL.
 */
export function safeInternalPath(raw: unknown, fallback: string): string {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > 2048) return fallback;
  if (!raw.startsWith("/")) return fallback;
  if (raw.startsWith("//")) return fallback;
  if (raw.includes("\\")) return fallback;
  if (/[\u0000-\u001f\u007f]/.test(raw)) return fallback;
  return raw;
}
