"use server";

import { getSessionProfile } from "@/lib/auth";
import { createAdminClient, hasServiceRoleKey } from "@/lib/supabase/admin";
import { isLocale } from "@/lib/i18n/locales";

/**
 * Abonnement d'un téléphone aux notifications (v55).
 *
 * Le navigateur fournit l'abonnement (adresse + clés) ; on l'enregistre au
 * nom du compte connecté, et à lui seul. Un même téléphone qui change de
 * compte (parent puis élève sur la même tablette) est réattribué au compte
 * courant : l'`endpoint` est unique.
 *
 * Ne lève jamais d'erreur : renvoie { ok, error }.
 */
export type PushResult = { ok: true } | { ok: false; error: string };

export async function savePushSubscription(input: {
  endpoint: string;
  p256dh: string;
  auth: string;
  locale: string;
  userAgent?: string;
}): Promise<PushResult> {
  try {
    const { profile } = await getSessionProfile();
    if (!profile || profile.role === "super_admin") return { ok: false, error: "forbidden" };
    if (!hasServiceRoleKey()) return { ok: false, error: "server" };
    const endpoint = String(input.endpoint ?? "");
    if (!/^https:\/\//.test(endpoint) || !input.p256dh || !input.auth) {
      return { ok: false, error: "invalid" };
    }
    const { error } = await createAdminClient()
      .from("push_subscriptions")
      .upsert(
        {
          profile_id: profile.id,
          endpoint: endpoint.slice(0, 1000),
          p256dh: String(input.p256dh).slice(0, 200),
          auth: String(input.auth).slice(0, 100),
          locale: isLocale(input.locale) ? input.locale : "fr",
          user_agent: input.userAgent ? String(input.userAgent).slice(0, 300) : null,
          last_seen: new Date().toISOString(),
        },
        { onConflict: "endpoint" },
      );
    if (error) {
      console.warn("[push] save :", error.message);
      return { ok: false, error: "server" };
    }
    return { ok: true };
  } catch (err) {
    console.warn("[push] save :", err);
    return { ok: false, error: "server" };
  }
}

export async function removePushSubscription(endpoint: string): Promise<PushResult> {
  try {
    const { profile } = await getSessionProfile();
    if (!profile || !hasServiceRoleKey()) return { ok: false, error: "server" };
    await createAdminClient()
      .from("push_subscriptions")
      .delete()
      .eq("endpoint", String(endpoint ?? ""))
      .eq("profile_id", profile.id);
    return { ok: true };
  } catch (err) {
    console.warn("[push] remove :", err);
    return { ok: false, error: "server" };
  }
}
