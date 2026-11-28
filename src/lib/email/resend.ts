/**
 * Envoi d'un email via l'API REST de Resend.
 *
 * Un simple `fetch` : aucune dépendance ajoutée. La fonction ne lève JAMAIS
 * d'exception — elle rend un résultat, pour que l'appelant ne puisse pas
 * transformer une panne d'email en erreur visible du visiteur.
 *
 * `Idempotency-Key` : Resend ignore un second envoi portant la même clé
 * (fenêtre de 24 h). En passant l'identifiant du message enregistré, un
 * double déclenchement ne produit jamais deux notifications.
 *
 * La clé API n'apparaît dans aucun résultat ni message d'erreur.
 */

export const RESEND_ENDPOINT = "https://api.resend.com/emails";

export type OutgoingEmail = {
  from: string;
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
  idempotencyKey?: string;
};

export type SendResult = { ok: true; id: string | null } | { ok: false; error: string };

export async function sendWithResend(
  config: { apiKey: string; fetch?: typeof fetch; timeoutMs?: number },
  email: OutgoingEmail,
): Promise<SendResult> {
  const fetchImpl = config.fetch ?? fetch;

  let response: Response;
  try {
    response = await fetchImpl(RESEND_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
        ...(email.idempotencyKey ? { "Idempotency-Key": email.idempotencyKey } : {}),
      },
      body: JSON.stringify({
        from: email.from,
        to: [email.to],
        subject: email.subject,
        html: email.html,
        text: email.text,
        ...(email.replyTo ? { reply_to: email.replyTo } : {}),
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(config.timeoutMs ?? 8000),
    });
  } catch (error) {
    const reason = error instanceof Error ? error.name : "erreur inconnue";
    return { ok: false, error: `Resend injoignable (${reason}).` };
  }

  const payload = (await response.json().catch(() => null)) as
    | { id?: string; message?: string; name?: string }
    | null;

  if (!response.ok) {
    // Le message de Resend (« domain not verified »…) aide au diagnostic et
    // ne contient pas la clé ; il est tout de même borné.
    const detail = payload?.message ? ` — ${String(payload.message).slice(0, 200)}` : "";
    return { ok: false, error: `Resend a répondu HTTP ${response.status}${detail}` };
  }

  return { ok: true, id: typeof payload?.id === "string" ? payload.id : null };
}
