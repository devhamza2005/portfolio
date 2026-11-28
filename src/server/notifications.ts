import "server-only";

import { siteConfig } from "@/config/site";
import type { ContactMessageForNotification } from "@/lib/email/contact-notification";
import { notifyContactMessage, type NotifyOutcome } from "@/lib/email/notifier";
import { sendWithResend } from "@/lib/email/resend";
import { env } from "@/lib/env";

/**
 * Notification email d'un nouveau message de contact (Resend).
 *
 * Active uniquement si RESEND_API_KEY, CONTACT_FROM_EMAIL et CONTACT_TO_EMAIL
 * sont renseignées. Sinon : rien n'est envoyé, et le message reste
 * consultable dans /admin/messages — comportement d'origine.
 */
export async function notifyNewContactMessage(
  message: ContactMessageForNotification,
): Promise<NotifyOutcome> {
  const apiKey = env.RESEND_API_KEY;

  const outcome = await notifyContactMessage(
    message,
    {
      apiKey,
      from: env.CONTACT_FROM_EMAIL,
      to: env.CONTACT_TO_EMAIL,
      adminUrl: `${siteConfig.url}/admin/messages`,
    },
    (email) => sendWithResend({ apiKey: apiKey ?? "" }, email),
  );

  if (outcome.status === "failed") {
    // Seul l'identifiant du message est journalisé — ni son contenu, ni
    // l'adresse du visiteur, ni la clé API.
    console.error(
      `[notifications] email non envoyé pour le message ${message.id} : ${outcome.error}`,
    );
  }

  return outcome;
}
