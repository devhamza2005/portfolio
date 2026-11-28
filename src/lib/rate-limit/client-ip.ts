/**
 * Adresse IP du client, telle que la voit l'application derrière ses proxies.
 *
 * Ordre de lecture :
 *  1. `x-vercel-forwarded-for` — posé par l'edge Vercel ;
 *  2. `x-forwarded-for` (première entrée) — sur Vercel, cet en-tête est
 *     RÉÉCRIT par la plateforme avec l'IP réelle du client : une valeur
 *     envoyée par le visiteur n'est pas transmise telle quelle ;
 *  3. `x-real-ip` ;
 *  4. `"unknown"` — développement local sans proxy.
 *
 * ⚠️ Hors de Vercel, sans proxy de confiance qui réécrit ces en-têtes, ils
 * sont fournis par le client et peuvent être falsifiés. La limitation de
 * débit reste alors contournable par rotation d'en-têtes — limite documentée.
 *
 * La valeur est bornée en longueur : elle est ensuite passée dans un HMAC, et
 * un en-tête de plusieurs kilo-octets ne doit rien coûter de plus.
 */
export function getClientIp(headers: Pick<Headers, "get">): string {
  const first = (value: string | null) => value?.split(",")[0]?.trim() || null;

  const ip =
    first(headers.get("x-vercel-forwarded-for")) ??
    first(headers.get("x-forwarded-for")) ??
    headers.get("x-real-ip")?.trim() ??
    null;

  return (ip || "unknown").slice(0, 64);
}
