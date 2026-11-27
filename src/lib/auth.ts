import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile, UserRole } from "@/types/database";

/**
 * Returns the current user + profile, or redirects to /login.
 *
 * Strict mode: a logged-in user *without* a profile row is treated as a
 * stale/invalid session. We sign them out and bounce to /login with an error
 * code — we never auto-create a profile (that was the source of phantom
 * "parent" accounts and role leakage).
 */
export const getSessionProfile = cache(_getSessionProfile);

async function _getSessionProfile(): Promise<{
  userId: string;
  email: string;
  profile: Profile;
}> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle<Profile>();

  if (!profile) {
    // Session exists but no profile → kill the session, force re-login.
    await supabase.auth.signOut();
    redirect("/login?e=no_profile");
  }

  return {
    userId: user.id,
    email: user.email ?? "",
    profile: profile as Profile,
  };
}

/**
 * Server guard: ensures the caller's role is in `allowed`. If not, redirects
 * the user to the home page that matches their actual role. Never silently
 * grants access.
 */
export async function requireRole(allowed: UserRole[]) {
  const { profile, userId, email } = await getSessionProfile();
  if (!allowed.includes(profile.role)) {
    redirect(profile.role === "super_admin" ? "/adash" : "/dashboard");
  }
  return { profile, userId, email };
}

/**
 * Server guard: ensures the caller has a school_id (i.e. is provisioned).
 * super_admin is always considered provisioned (they don't belong to a
 * school). Other roles without a school_id are bounced to /login with a
 * `no_school` flag so they see a clear message instead of broken empty pages.
 */
export async function requireProvisioned() {
  const { profile, userId, email } = await getSessionProfile();
  if (profile.role !== "super_admin" && !profile.school_id) {
    redirect("/login?e=no_school");
  }
  return { profile, userId, email };
}

/**
 * Garde dédiée à la console super-admin (`/adash`).
 *
 * Elle est séparée de `requireRole` pour une raison simple : la console a son
 * propre portail de connexion. Un visiteur non authentifié qui tombe sur une
 * URL de la console doit être renvoyé vers `/adash/login`, pas vers le portail
 * des écoles — sinon il se connecterait côté école et serait rejeté en boucle.
 *
 * L'URL discrète ne protège rien par elle-même : la sécurité réelle reste
 * cette vérification de rôle côté serveur, plus les policies RLS. L'URL évite
 * seulement qu'un parent curieux tombe sur un écran d'administration.
 */
export async function requireSuperAdmin() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/adash/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle<Profile>();

  if (!profile) {
    await supabase.auth.signOut();
    redirect("/adash/login?e=no_profile");
  }

  if (profile.role !== "super_admin") {
    // Un compte valide mais non habilité repart vers son propre espace.
    redirect("/dashboard");
  }

  return { profile: profile as Profile, userId: user.id, email: user.email ?? "" };
}
