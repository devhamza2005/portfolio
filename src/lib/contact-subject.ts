import { localizedPath, type Locale } from "@/lib/i18n/config";
import { interpolate } from "@/lib/i18n/format";

/**
 * ═══════════════════════════════════════════════════════════════════════════
 *  « EN SAVOIR PLUS — ME CONTACTER » — sujet prérempli
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * Chaque étude de cas invite à demander plus de détails. Le lien mène à la
 * section Contact EXISTANTE de l'accueil (aucun nouveau formulaire, aucune
 * modification de la Server Action) avec le sujet prérempli :
 *
 *     /fr?subject=Projet%20%3A%20Parking%20Management%20RFID#contact
 *
 * Le paramètre est lu côté navigateur par le formulaire (l'accueil reste une
 * page statique : aucune lecture de `searchParams` côté serveur). La valeur
 * lue est nettoyée et bornée à la limite du schéma de contact (200
 * caractères) ; elle n'est jamais injectée comme HTML — seulement comme
 * valeur d'un champ texte, que le visiteur peut modifier.
 */

export const SUBJECT_PARAM = "subject";
/** Identique à `contactSchema` (src/schemas/contact.schema.ts). */
export const SUBJECT_MAX_LENGTH = 200;

/** Lien vers le formulaire de contact, sujet prérempli avec le nom du projet. */
export function projectContactHref(locale: Locale, projectTitle: string, subjectTemplate: string): string {
  const subject = cleanSubject(interpolate(subjectTemplate, { title: projectTitle }));
  const query = subject ? `?${new URLSearchParams({ [SUBJECT_PARAM]: subject }).toString()}` : "";
  return `${localizedPath(locale, "/")}${query}#contact`;
}

/** Sujet transmis dans l'URL (`?subject=…`), nettoyé ; `null` s'il est absent ou vide. */
export function readSubjectParam(search: string): string | null {
  let value: string | null;
  try {
    value = new URLSearchParams(search).get(SUBJECT_PARAM);
  } catch {
    return null;
  }
  if (value === null) return null;
  const subject = cleanSubject(value);
  return subject || null;
}

/** Retire les caractères de contrôle, compacte les espaces, borne la longueur. */
function cleanSubject(value: string): string {
  return (
    value
      .replace(/[\u0000-\u001F\u007F]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, SUBJECT_MAX_LENGTH)
      .trim()
  );
}
