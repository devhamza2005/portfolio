import {
  buildContactNotification,
  toSingleLine,
  type ContactMessageForNotification,
} from "./contact-notification";
import type { OutgoingEmail, SendResult } from "./resend";

/**
 * Orchestration de la notification — pure, toutes dépendances injectées.
 *
 * Contrat : appelée APRÈS l'enregistrement du message en base. Elle ne lève
 * jamais : le message est déjà en sécurité dans /admin/messages, une panne
 * d'email n'a donc qu'un effet — un journal d'erreur.
 */

export type NotifierConfig = {
  apiKey?: string;
  from?: string;
  to?: string;
  adminUrl: string;
};

export type NotifyOutcome =
  | { status: "sent"; id: string | null }
  | { status: "skipped"; reason: "not-configured" }
  | { status: "failed"; error: string };

/** Adresse plausible, sans caractère capable de casser un en-tête. */
const SAFE_EMAIL = /^[^\s<>()[\],;:"\\]+@[^\s<>()[\],;:"\\]+\.[^\s<>()[\],;:"\\]+$/;

export function isNotifierConfigured(config: NotifierConfig): boolean {
  return Boolean(config.apiKey && config.from && config.to);
}

export async function notifyContactMessage(
  message: ContactMessageForNotification,
  config: NotifierConfig,
  send: (email: OutgoingEmail) => Promise<SendResult>,
): Promise<NotifyOutcome> {
  if (!isNotifierConfigured(config)) {
    return { status: "skipped", reason: "not-configured" };
  }

  try {
    const built = buildContactNotification(message, { adminUrl: config.adminUrl });
    const replyTo = toSingleLine(message.email, 254);

    const result = await send({
      from: config.from!,
      to: config.to!,
      subject: built.subject,
      html: built.html,
      text: built.text,
      // Validé par Zod à la saisie ; revérifié ici car il devient un en-tête.
      replyTo: SAFE_EMAIL.test(replyTo) ? replyTo : undefined,
      idempotencyKey: `contact-message-${message.id}`,
    });

    return result.ok ? { status: "sent", id: result.id } : { status: "failed", error: result.error };
  } catch (error) {
    return { status: "failed", error: error instanceof Error ? error.message : String(error) };
  }
}
