import webpush from "web-push";
import { createAdminClient, hasServiceRoleKey } from "@/lib/supabase/admin";
import { t, type DictionaryKey } from "@/lib/i18n/dictionary";
import { isLocale, type Locale } from "@/lib/i18n/locales";

/**
 * Notifications sur le téléphone (v55, Web Push).
 *
 * Tout ici est « au mieux » : une notification qui ne part pas ne doit
 * JAMAIS faire échouer l'action qui l'a déclenchée (l'absence est déjà
 * enregistrée, l'annonce déjà publiée). Aucune fonction ne lève d'erreur.
 *
 * Sans les clés VAPID sur Vercel (NEXT_PUBLIC_VAPID_PUBLIC_KEY,
 * VAPID_PRIVATE_KEY, VAPID_SUBJECT) ou sans la migration v26, rien n'est
 * envoyé et rien ne casse.
 *
 * Le texte est écrit dans la langue enregistrée avec chaque téléphone, au
 * moment où la personne a activé les notifications.
 */

export type PushEvent =
  | { key: "push.n.absence" | "push.n.absenceJustified"; vars: { name: string }; body?: string }
  | { key: "push.n.message"; vars: { name: string }; body?: string }
  | { key: "push.n.announcement"; body?: string }
  | { key: "push.n.homework" | "push.n.grade"; vars: { subject: string }; body?: string };

type Payload = PushEvent & { url: string; tag?: string };

let configured: boolean | null = null;
function configure(): boolean {
  if (configured !== null) return configured;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT || "https://madrasatidz.com";
  if (!pub || !priv || !hasServiceRoleKey()) {
    configured = false;
    return false;
  }
  try {
    webpush.setVapidDetails(subject, pub, priv);
    configured = true;
  } catch (err) {
    console.warn("[push] clés VAPID invalides :", err);
    configured = false;
  }
  return configured;
}

export function pushConfigured(): boolean {
  return configure();
}

function render(locale: Locale, p: Payload) {
  let title = t(locale, p.key as DictionaryKey);
  const vars = "vars" in p ? (p.vars as Record<string, string>) : {};
  for (const [k, v] of Object.entries(vars)) title = title.replaceAll(`{${k}}`, v);
  const body = "body" in p && p.body ? p.body.slice(0, 160) : "";
  return JSON.stringify({ title, body, url: p.url, tag: p.tag });
}

/**
 * Envoie une notification à des comptes (tous leurs téléphones abonnés).
 * Les abonnements expirés (404 / 410) sont supprimés au passage.
 * Plafonné à 4 secondes : au-delà, on rend la main à l'action.
 */
export async function pushToProfiles(profileIds: string[], payload: Payload): Promise<void> {
  try {
    const ids = Array.from(new Set(profileIds.filter(Boolean)));
    if (ids.length === 0 || !configure()) return;
    const admin = createAdminClient();
    const { data: subs, error } = await admin
      .from("push_subscriptions")
      .select("id, endpoint, p256dh, auth, locale")
      .in("profile_id", ids);
    if (error || !subs?.length) return;

    const expired: string[] = [];
    const sends = (subs as any[]).map(async (s) => {
      const locale: Locale = isLocale(s.locale) ? s.locale : "fr";
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          render(locale, payload),
          { TTL: 60 * 60 * 24, urgency: "normal" },
        );
      } catch (err: any) {
        const code = err?.statusCode;
        if (code === 404 || code === 410) expired.push(s.id);
        else console.warn("[push] envoi échoué :", code ?? err?.message);
      }
    });
    await Promise.race([
      Promise.allSettled(sends),
      new Promise((r) => setTimeout(r, 4000)),
    ]);
    if (expired.length) {
      await admin.from("push_subscriptions").delete().in("id", expired);
    }
  } catch (err) {
    console.warn("[push] pushToProfiles :", err);
  }
}

/**
 * Les comptes d'une famille : le compte élève (s'il existe) et les comptes
 * parents (student_parents, la source de vérité depuis v18, plus
 * students.parent_id pour les anciennes fiches). Renvoie une liste par
 * élève, pour les notifications qui portent le prénom de l'enfant.
 */
export async function familyAccounts(studentIds: string[]): Promise<Map<string, string[]>> {
  const out = new Map<string, string[]>();
  try {
    const ids = Array.from(new Set(studentIds.filter(Boolean)));
    if (ids.length === 0 || !hasServiceRoleKey()) return out;
    const admin = createAdminClient();
    const [studentsRes, linksRes, accountsRes] = await Promise.all([
      admin.from("students").select("id, parent_id").in("id", ids),
      admin.from("student_parents").select("student_id, parent_id").in("student_id", ids),
      admin.from("profiles").select("id, student_id").eq("role", "student").in("student_id", ids),
    ]);
    const add = (sid: string, pid: string | null | undefined) => {
      if (!pid) return;
      const list = out.get(sid) ?? [];
      if (!list.includes(pid)) list.push(pid);
      out.set(sid, list);
    };
    ((studentsRes.data as any[]) ?? []).forEach((s) => add(s.id, s.parent_id));
    ((linksRes.data as any[]) ?? []).forEach((l) => add(l.student_id, l.parent_id));
    ((accountsRes.data as any[]) ?? []).forEach((p) => add(p.student_id, p.id));
  } catch (err) {
    console.warn("[push] familyAccounts :", err);
  }
  return out;
}

/** Tous les comptes des familles d'une classe. */
export async function classFamilyAccounts(classId: string, schoolId: string): Promise<string[]> {
  try {
    if (!hasServiceRoleKey()) return [];
    const admin = createAdminClient();
    const { data } = await admin
      .from("students")
      .select("id")
      .eq("class_id", classId)
      .eq("school_id", schoolId);
    const map = await familyAccounts(((data as any[]) ?? []).map((s) => s.id));
    return Array.from(new Set(Array.from(map.values()).flat()));
  } catch {
    return [];
  }
}

/** Tous les comptes d'une école (parents, élèves, enseignants), sauf `except`. */
export async function schoolAccounts(schoolId: string, except?: string): Promise<string[]> {
  try {
    if (!hasServiceRoleKey()) return [];
    const admin = createAdminClient();
    const { data } = await admin
      .from("profiles")
      .select("id")
      .eq("school_id", schoolId)
      .in("role", ["parent", "student", "teacher"]);
    return ((data as any[]) ?? []).map((p) => p.id).filter((id) => id !== except);
  } catch {
    return [];
  }
}
