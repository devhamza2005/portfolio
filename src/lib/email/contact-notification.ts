/**
 * ═══════════════════════════════════════════════════════════════════════════
 *  NOTIFICATION « NOUVEAU MESSAGE DE CONTACT » — contenu de l'email
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * Module pur : aucune lecture d'environnement, aucun réseau. Testable seul.
 *
 * ── Sécurité ──────────────────────────────────────────────────────────────
 *
 * Tout ce qui vient du visiteur (nom, email, sujet, message) est ÉCHAPPÉ
 * avant d'entrer dans le HTML : un message contenant `<script>` ou un lien
 * piégé s'affiche comme du texte, jamais comme du balisage. Le sujet est
 * débarrassé des retours à la ligne, et le tout est borné en longueur.
 *
 * L'email est envoyé AU PROPRIÉTAIRE du portfolio uniquement — aucune
 * réponse automatique n'est adressée au visiteur.
 */

export type ContactMessageForNotification = {
  id: string;
  name: string;
  email: string;
  subject: string | null;
  message: string;
  createdAt: Date;
};

export type BuiltEmail = { subject: string; html: string; text: string };

const HTML_ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => HTML_ESCAPES[char] ?? char);
}

/** Une ligne d'en-tête ne doit contenir ni retour à la ligne ni caractère de contrôle. */
export function toSingleLine(value: string, max = 150): string {
  return value
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: "Africa/Casablanca",
  }).format(date);
}

export function buildContactNotification(
  message: ContactMessageForNotification,
  options: { adminUrl: string },
): BuiltEmail {
  const name = toSingleLine(message.name, 120);
  const subjectLine = message.subject ? toSingleLine(message.subject, 120) : "";
  const subject = toSingleLine(
    subjectLine ? `Nouveau message — ${name} : ${subjectLine}` : `Nouveau message de ${name}`,
  );
  const receivedAt = formatDate(message.createdAt);
  const body = message.message.slice(0, 5000);

  const rows: [string, string][] = [
    ["Nom", name],
    ["Email", message.email],
    ...(subjectLine ? ([["Sujet", subjectLine]] as [string, string][]) : []),
    ["Reçu le", receivedAt],
  ];

  const text = [
    "Nouveau message reçu depuis le formulaire de contact du portfolio.",
    "",
    ...rows.map(([label, value]) => `${label} : ${value}`),
    "",
    "Message :",
    body,
    "",
    `Boîte de réception : ${options.adminUrl}`,
    "Répondre à cet email écrit directement à l'expéditeur.",
  ].join("\n");

  const htmlRows = rows
    .map(
      ([label, value]) =>
        `<tr><td style="padding:4px 16px 4px 0;color:#6b7280;white-space:nowrap;vertical-align:top">${escapeHtml(label)}</td>` +
        `<td style="padding:4px 0;color:#111827">${escapeHtml(value)}</td></tr>`,
    )
    .join("");

  const html = `<!doctype html>
<html lang="fr">
<body style="margin:0;padding:24px;background:#f5f5f7;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif">
  <table role="presentation" width="100%" style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:12px;border:1px solid #e5e7eb">
    <tr><td style="padding:24px 24px 8px">
      <p style="margin:0 0 4px;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#dc2626">Portfolio — Contact</p>
      <h1 style="margin:0;font-size:18px;color:#111827">Nouveau message reçu</h1>
    </td></tr>
    <tr><td style="padding:8px 24px">
      <table role="presentation" style="font-size:14px;border-collapse:collapse">${htmlRows}</table>
    </td></tr>
    <tr><td style="padding:8px 24px">
      <div style="padding:16px;background:#f9fafb;border-radius:8px;font-size:14px;line-height:1.6;color:#111827;white-space:pre-wrap;word-break:break-word">${escapeHtml(body)}</div>
    </td></tr>
    <tr><td style="padding:16px 24px 24px;font-size:13px;color:#6b7280">
      <a href="${escapeHtml(options.adminUrl)}" style="color:#dc2626">Ouvrir la boîte de réception</a>
      — ou répondez directement à cet email.
    </td></tr>
  </table>
</body>
</html>`;

  return { subject, html, text };
}
