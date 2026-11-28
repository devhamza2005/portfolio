"use server";

import { redirect } from "next/navigation";
import { AuthError } from "next-auth";

import { safeInternalPath } from "@/lib/safe-redirect";
import { loginSchema } from "@/schemas/auth.schema";
import { signIn, signOut } from "@/server/auth";
import { isRateLimitedSignin } from "@/server/auth-errors";

export type LoginState = {
  error?: string;
  fieldErrors?: Partial<Record<"email" | "password", string>>;
};

/**
 * Connexion au back-office.
 *
 * Le message d'erreur est volontairement identique que l'email soit inconnu ou
 * que le mot de passe soit faux : distinguer les deux cas permettrait
 * d'énumérer les comptes existants.
 *
 * La limitation de débit (5 tentatives / 5 min / IP) n'est plus faite ici
 * mais dans `authorize()` (src/server/auth.ts), par lequel passent aussi les
 * appels directs à l'endpoint Auth.js. Cette action ne fait que traduire le
 * refus en message.
 */
export async function loginAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    const fieldErrors: LoginState["fieldErrors"] = {};
    for (const issue of parsed.error.issues) {
      const field = issue.path[0];
      if (field === "email" || field === "password") fieldErrors[field] = issue.message;
    }
    return { fieldErrors };
  }

  // Seules les redirections internes sont acceptées : une URL absolue
  // permettrait de renvoyer l'utilisateur vers un site tiers après connexion.
  const target = safeInternalPath(formData.get("from"), "/admin");

  try {
    await signIn("credentials", { ...parsed.data, redirect: false });
  } catch (error) {
    if (isRateLimitedSignin(error)) {
      const minutes = Math.max(1, Math.ceil(error.retryAfter / 60));
      return { error: `Trop de tentatives. Réessayez dans ${minutes} minute(s).` };
    }
    if (error instanceof AuthError) {
      return { error: "Identifiants incorrects." };
    }
    throw error;
  }

  redirect(target);
}

export async function logoutAction() {
  await signOut({ redirectTo: "/login" });
}
