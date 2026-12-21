import { createClient } from "@/lib/supabase/server";
import { getSessionProfile } from "@/lib/auth";
import { getStaffScope } from "@/lib/teaching";
import type { FeatureKey } from "@/lib/features";
import { familyClassIds } from "@/lib/children";
import { resolvePartners } from "@/lib/partners";
import { st } from "@/lib/i18n/server";

export interface NotifItem {
  id: string;
  feature: FeatureKey;
  title: string;
  body: string;
  timestamp: string;
  /** Where clicking this notification should navigate. */
  href: string;
}

/**
 * Fetches a unified notification feed for the current user.
 *
 * Rules:
 *   - Items the current user CREATED are filtered out (no "you got
 *     notified about your own action" noise). For messages: skip rows
 *     where I'm the sender. For homework/exams/remedials: skip rows
 *     where created_by = me.
 *   - Each per-table fetch is wrapped in `safe()` → empty array on
 *     any error so a missing table can never crash AppHeader.
 *   - Promise.allSettled isolates failures further.
 *   - Top-level try/catch is the last-resort guard.
 *
 * This function is rendered on EVERY authenticated page (AppHeader), so
 * it MUST NEVER throw.
 */
/** Au-delà de trois semaines, une nouveauté n'en est plus une. */
const WINDOW_DAYS = 21;

export async function fetchNotifications(limit = 30): Promise<NotifItem[]> {
  try {
    const { profile } = await getSessionProfile();
    if (profile.role === "super_admin") return [];

    const supabase = createClient();
    const meId = profile.id;
    const since = new Date(Date.now() - WINDOW_DAYS * 864e5).toISOString();
    const isDirector = profile.role === "director";

    const settled = await Promise.allSettled([
      safe(() =>
        supabase
          .from("homework")
          .select("id, subject, title, created_at, created_by, class_id")
          .gte("created_at", since)
          .order("created_at", { ascending: false })
          .limit(limit),
      ),
      safe(() =>
        // Notifications only for messages I RECEIVED, not sent.
        supabase
          .from("messages")
          .select("id, sender_id, recipient_id, subject, body, created_at")
          .eq("recipient_id", meId)
          .gte("created_at", since)
          .order("created_at", { ascending: false })
          .limit(limit),
      ),
      safe(() =>
        supabase
          .from("payments")
          .select("id, description, amount, status, created_at, student_id")
          .gte("created_at", since)
          .order("created_at", { ascending: false })
          .limit(limit),
      ),
      safe(() =>
        supabase
          .from("absences")
          .select("id, date, reason, created_at, student_id")
          .gte("created_at", since)
          .order("created_at", { ascending: false })
          .limit(limit),
      ),
      // Plus de « cours ajouté » (v57) : saisir une grille créait des
      // centaines de notifications d'un coup, pour une information qui ne
      // change pas de l'année.
      Promise.resolve([] as any[]),
      safe(() =>
        supabase
          .from("exams")
          .select("id, subject, exam_date, created_at, created_by, class_id")
          .gte("created_at", since)
          .order("created_at", { ascending: false })
          .limit(limit),
      ),
      safe(() =>
        supabase
          .from("remedials")
          .select(
            "id, session_date, duration_minutes, reason, created_at, created_by, student_id",
          )
          .gte("created_at", since)
          .order("created_at", { ascending: false })
          .limit(limit),
      ),
      safe(() =>
        supabase
          .from("announcements")
          .select("id, title, body, created_at, created_by")
          .gte("created_at", since)
          .order("created_at", { ascending: false })
          .limit(limit),
      ),
    ]);

    let [hw, msg, pay, abs, , ex, rem, ann] = settled.map((r) =>
      r.status === "fulfilled" ? r.value : [],
    );

    // Une famille ne reçoit que les devoirs et examens de SA classe.
    if (profile.role === "student" || profile.role === "parent") {
      const mine = new Set(await familyClassIds(profile as any));
      hw = (hw as any[]).filter((x) => mine.has(x.class_id));
      ex = (ex as any[]).filter((x) => mine.has(x.class_id));
    }

    // La direction saisit elle-même les échéances : se notifier de ses
    // propres factures n'a aucun sens.
    if (isDirector) pay = [];

    // Enseignant : ni messages, ni paiements, ni rattrapages, ni annonces
    // (ces pages lui sont fermées), et seulement ses classes pour le reste.
    if (profile.role === "teacher") {
      const mine = new Set((await getStaffScope())?.classIds ?? []);
      const inMine = (x: any) => mine.has(x.class_id);
      hw = (hw as any[]).filter(inMine);
      ex = (ex as any[]).filter(inMine);
      msg = pay = abs = rem = ann = [];
    }

    // Resolve sender names for received messages.
    const senderIds = Array.from(
      new Set((msg as any[]).map((m: any) => m.sender_id).filter(Boolean)),
    );
    let senderName = new Map<string, string>();
    if (senderIds.length > 0) {
      try {
        // Une famille n'a pas le droit de lire le profil du directeur (RLS) :
        // lu directement, l'expéditeur s'affichait « Madrasati ».
        const senders = await resolvePartners(senderIds as string[]);
        senders.forEach((s) => senderName.set(s.id, s.full_name));
      } catch {
        /* fallback to "Système" below */
      }
    }

    const studentIds = Array.from(
      new Set(
        [...(abs as any[]), ...(rem as any[])].map((x: any) => x.student_id).filter(Boolean),
      ),
    );
    const studentName = new Map<string, string>();
    if (studentIds.length > 0) {
      try {
        const { data: kids } = await supabase
          .from("students")
          .select("id, full_name")
          .in("id", studentIds);
        (kids ?? []).forEach((k: any) =>
          studentName.set(k.id, String(k.full_name ?? "").split(/\s+/)[0]),
        );
      } catch {
        /* sans prénom */
      }
    }
    const withName = (base: string, sid: string | null) =>
      sid && studentName.get(sid) ? `${base} · ${studentName.get(sid)}` : base;

    const out: NotifItem[] = [];

    (hw as any[]).forEach((h) => {
      if (h.created_by === meId) return; // skip my own
      out.push({
        id: `hw-${h.id}`,
        feature: "homework",
        title: `${st("notif.t.homework")} · ${h.subject}`,
        body: `${h.title}`,
        timestamp: h.created_at,
        href: "/homework",
      });
    });

    (msg as any[]).forEach((m) => {
      out.push({
        id: `msg-${m.id}`,
        feature: "messages",
        title: `${st("notif.t.message")} · ${senderName.get(m.sender_id) ?? "Madrasati"}`,
        body: m.subject ?? m.body ?? "",
        timestamp: m.created_at,
        href: m.sender_id ? `/messages/${m.sender_id}` : "/messages",
      });
    });

    (pay as any[]).forEach((p) => {
      out.push({
        id: `pay-${p.id}`,
        feature: "payments",
        title: p.status === "paid" ? st("notif.t.paymentPaid") : st("notif.t.paymentDue"),
        body: `${p.description ?? ""}`,
        timestamp: p.created_at,
        href: "/payments",
      });
    });

    (abs as any[]).forEach((a) => {
      out.push({
        id: `abs-${a.id}`,
        feature: "absences",
        title: withName(st("notif.t.absence"), a.student_id),
        body: a.reason ?? "",
        timestamp: a.created_at,
        href: "/absences",
      });
    });

    (ex as any[]).forEach((e) => {
      if (e.created_by === meId) return; // skip my own
      out.push({
        id: `ex-${e.id}`,
        feature: "exams",
        title: `${st("notif.t.exam")} · ${e.subject}`,
        body: `${e.exam_date ?? ""}`,
        timestamp: e.created_at,
        href: "/exams",
      });
    });

    (rem as any[]).forEach((r) => {
      if (r.created_by === meId) return; // skip my own
      out.push({
        id: `rem-${r.id}`,
        feature: "remedials",
        title: withName(st("notif.t.remedial"), r.student_id),
        body: `${r.reason ?? ""}${r.session_date ? ` — ${r.session_date}` : ""}`,
        timestamp: r.created_at,
        href: "/remedials",
      });
    });

    (ann as any[]).forEach((a) => {
      if (a.created_by === meId) return; // director skips own announcement
      out.push({
        id: `ann-${a.id}`,
        feature: "announcements",
        title: `${st("notif.t.announcement")} · ${a.title}`,
        body: a.body ?? "",
        timestamp: a.created_at,
        href: "/announcements",
      });
    });

    out.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
    return out.slice(0, limit);
  } catch (err) {
    console.error("[fetchNotifications] swallowed error:", err);
    return [];
  }
}

async function safe<T>(fn: () => PromiseLike<{ data: T | null; error: any }>): Promise<T[]> {
  try {
    const { data, error } = await fn();
    if (error) return [];
    return (data as unknown as T[]) ?? [];
  } catch {
    return [];
  }
}
