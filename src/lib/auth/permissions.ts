/**
 * ═══════════════════════════════════════════════════════════════════════════
 *  MATRICE DES PERMISSIONS (RBAC) — source unique de vérité
 * ═══════════════════════════════════════════════════════════════════════════
 *
 *  | Permission            | ADMIN | EDITOR |
 *  |-----------------------|-------|--------|
 *  | dashboard.view        |  oui  |  oui   |
 *  | content.manage        |  oui  |  oui   |  projets, expériences, stack…
 *  | translations.manage   |  oui  |  oui   |
 *  | media.upload          |  oui  |  oui   |  téléverser, lister
 *  | media.update          |  oui  |  oui   |  texte alternatif, légende
 *  | media.delete          |  oui  |  non   |  suppression définitive
 *  | messages.manage       |  oui  |  non   |  données personnelles des visiteurs
 *  | profile.manage        |  oui  |  non   |  identité, CV, SEO — paramètres sensibles
 *  | users.manage          |  oui  |  non   |  réservé (aucun écran à ce jour)
 *
 * Ce module ne fait que DÉCIDER. L'application de la décision se fait côté
 * serveur, dans `src/server/guards.ts`, au début de chaque Server Action et
 * de chaque page sensible. Masquer un bouton dans l'interface n'est qu'un
 * confort : ce n'est jamais la protection.
 *
 * Module pur (aucun import serveur) : testable par Vitest, et utilisable par
 * les composants pour adapter l'affichage.
 */

export type Role = "ADMIN" | "EDITOR";

export const PERMISSIONS = [
  "dashboard.view",
  "content.manage",
  "translations.manage",
  "media.upload",
  "media.update",
  "media.delete",
  "messages.manage",
  "profile.manage",
  "users.manage",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

const EDITOR_PERMISSIONS: ReadonlySet<Permission> = new Set<Permission>([
  "dashboard.view",
  "content.manage",
  "translations.manage",
  "media.upload",
  "media.update",
]);

/**
 * Rôle → permissions. Un rôle inconnu (valeur corrompue, jeton forgé) n'a
 * AUCUNE permission : le refus est la valeur par défaut.
 */
export function can(role: unknown, permission: Permission): boolean {
  if (role === "ADMIN") return PERMISSIONS.includes(permission);
  if (role === "EDITOR") return EDITOR_PERMISSIONS.has(permission);
  return false;
}

/**
 * Permission exigée par les actions CRUD génériques pour une ressource.
 *
 * Le profil et les messages passent par les mêmes actions génériques que le
 * contenu (ressources `system`) : sans cette correspondance, un éditeur
 * pourrait modifier le profil ou lire les messages en appelant l'action
 * directement.
 */
export function resourcePermission(resourceKey: string): Permission {
  switch (resourceKey) {
    case "profile":
      return "profile.manage";
    case "messages":
      return "messages.manage";
    default:
      return "content.manage";
  }
}
