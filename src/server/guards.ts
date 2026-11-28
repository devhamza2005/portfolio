import "server-only";

import { notFound, redirect } from "next/navigation";
import { cache } from "react";

import { can, type Permission } from "@/lib/auth/permissions";

import { auth } from "@/server/auth";
import { db } from "@/server/db";

/**
 * Gardes serveur — deuxième et troisième lignes de défense (§15).
 *
 * `proxy.ts` ne fait que rediriger l'utilisateur non connecté : c'est du
 * confort de navigation, pas de la sécurité (le cookie n'y est pas vérifié
 * cryptographiquement). La vraie protection est ici, et elle est appelée :
 *   1. dans le layout /admin  → protège toutes les pages du back-office,
 *   2. au début de CHAQUE Server Action → protège les mutations même si
 *      elles sont invoquées directement, hors de l'interface.
 */

export type AdminSession = {
  id: string;
  email: string;
  name: string;
  role: "ADMIN" | "EDITOR";
};

/**
 * Retourne la session si l'utilisateur est authentifié, sinon `null`.
 *
 * ── Le JWT ne fait pas foi pour le rôle ───────────────────────────────────
 *
 * Le jeton de session est signé à la connexion et vit 8 heures. S'y fier
 * seul voudrait dire qu'un compte supprimé, ou dont le rôle a été abaissé,
 * conserverait ses droits jusqu'à l'expiration. L'utilisateur est donc relu
 * en base : un compte disparu n'a plus de session, et le rôle appliqué est
 * toujours le rôle COURANT.
 *
 * `cache()` limite cette lecture à une seule requête par rendu, même si
 * layout, page et action appellent tous la garde.
 */
export const getCurrentUser = cache(async (): Promise<AdminSession | null> => {
  const session = await auth();
  if (!session?.user?.id) return null;

  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, email: true, name: true, role: true },
  });
  if (!user) return null;

  return { id: user.id, email: user.email, name: user.name, role: user.role };
});

/**
 * Exige une session ouvrant l'accès au back-office.
 * Redirige vers /login si absente ; un rôle sans accès au tableau de bord
 * reçoit une 404 (aucune information sur l'existence de la zone).
 *
 * `forbidden()` n'est pas utilisé : dans Next.js 16 il exige le drapeau
 * expérimental `authInterrupts`, et lèverait sinon une erreur 500.
 */
export async function requireAdmin(): Promise<AdminSession> {
  const user = await getCurrentUser();

  if (!user) redirect("/login");
  if (!can(user.role, "dashboard.view")) notFound();

  return user;
}

/**
 * Exige une permission pour afficher une PAGE du back-office.
 * Sans elle, retour au tableau de bord.
 */
export async function requirePermission(permission: Permission): Promise<AdminSession> {
  const user = await requireAdmin();
  if (!can(user.role, permission)) redirect("/admin");
  return user;
}

/**
 * Variante non redirigeante, destinée aux Server Actions : elle lève une
 * erreur au lieu de tenter une redirection, afin que l'action retourne un
 * résultat exploitable par le formulaire.
 */
export class UnauthorizedError extends Error {
  constructor() {
    super("Action non autorisée : authentification requise.");
    this.name = "UnauthorizedError";
  }
}

export async function requireAdminOrThrow(): Promise<AdminSession> {
  const user = await getCurrentUser();
  if (!user || !can(user.role, "dashboard.view")) throw new UnauthorizedError();
  return user;
}

/** Utilisateur authentifié, mais dont le rôle n'ouvre pas cette opération. */
export class ForbiddenError extends Error {
  constructor(readonly permission: Permission) {
    super(`Permission insuffisante : ${permission}.`);
    this.name = "ForbiddenError";
  }
}

/** Message affiché au back-office quand une action est refusée par le RBAC. */
export const FORBIDDEN_MESSAGE = "Votre rôle ne permet pas cette action.";

/**
 * Exige une permission dans une Server Action — à appeler AVANT toute
 * validation ou lecture de la base. Lève `UnauthorizedError` sans session,
 * `ForbiddenError` si le rôle est insuffisant.
 */
export async function requirePermissionOrThrow(permission: Permission): Promise<AdminSession> {
  const user = await requireAdminOrThrow();
  if (!can(user.role, permission)) throw new ForbiddenError(permission);
  return user;
}
