import { requireModule } from "@/lib/school";
import { timeAgo } from "@/lib/time-ago";
import Link from "next/link";
import { MessagesSquare, ChevronRight, Inbox } from "lucide-react";
import { TopBar } from "@/components/nav/TopBar";
import { st, getServerLocale } from "@/lib/i18n/server";
import { Realtime } from "@/components/Realtime";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient, hasServiceRoleKey } from "@/lib/supabase/admin";
import { resolvePartners } from "@/lib/partners";
import { requireRole } from "@/lib/auth";
import { initials } from "@/lib/utils";
import { MessageComposer } from "@/components/messages/MessageComposer";

/**
 * Messages page: shows a list of CONVERSATIONS (grouped by partner) so a
 * user never sees their own outgoing messages as "received from
 * themselves". Click a conversation → /messages/[partnerId] for the
 * chat-style thread.
 */
export default async function MessagesPage() {
  const { profile } = await requireRole(["director", "parent", "student"]);
  await requireModule("messages");
  const supabase = createClient();

  // Pull every message the current user can see (RLS already restricts
  // to: I'm sender OR I'm recipient OR I'm a director of the school).
  const { data: messagesRaw } = await supabase
    .from("messages")
    .select("id, sender_id, recipient_id, subject, body, read_at, created_at")
    .order("created_at", { ascending: false });

  const all = (messagesRaw as any[]) ?? [];

  // Group by partner = the other end of each message.
  // Outgoing broadcasts (recipient_id null) are skipped from the
  // conversation list since there's no single partner to thread with.
  type Conv = {
    partnerId: string;
    lastMessage: any;
    unreadCount: number;
  };
  const byPartner = new Map<string, Conv>();
  for (const m of all) {
    let partnerId: string | null = null;
    if (m.sender_id === profile.id) partnerId = m.recipient_id ?? null;
    else if (m.recipient_id === profile.id) partnerId = m.sender_id ?? null;
    else continue; // director seeing school-wide messages they're not party to
    if (!partnerId) continue;
    const existing = byPartner.get(partnerId);
    const unreadInc = m.recipient_id === profile.id && !m.read_at ? 1 : 0;
    if (!existing) {
      byPartner.set(partnerId, {
        partnerId,
        lastMessage: m,
        unreadCount: unreadInc,
      });
    } else {
      existing.unreadCount += unreadInc;
      // messages are ordered DESC, so the first time we see a partner is
      // already the most recent — no need to overwrite lastMessage.
    }
  }

  const conversations = Array.from(byPartner.values()).sort((a, b) =>
    b.lastMessage.created_at.localeCompare(a.lastMessage.created_at),
  );

  // Resolve partner names in one batched query.
  // Même raison que dans le fil : un élève ne peut pas lire le profil du
  // directeur, et la liste affichait alors une conversation sans nom.
  const partnerById = new Map<string, string>();
  const resolved = await resolvePartners(conversations.map((c) => c.partnerId));
  resolved.forEach((p, id) => partnerById.set(id, p.full_name));

  const isDirector = profile.role === "director";

  // Director-only: prefetch class + student lists for the composer.
  let classes: { id: string; name: string }[] = [];
  let students: { id: string; full_name: string; class_id: string | null }[] = [];
  let parents: { id: string; full_name: string; children: string[] }[] = [];
  if (isDirector && profile.school_id) {
    let reader: any = supabase;
    if (hasServiceRoleKey()) {
      try {
        reader = createAdminClient();
      } catch {
        reader = supabase;
      }
    }
    const [clsRes, stRes, parRes] = await Promise.all([
      reader
        .from("classes")
        .select("id, name")
        .eq("school_id", profile.school_id)
        .order("name"),
      reader
        .from("students")
        .select("id, full_name, class_id, parent_id")
        .eq("school_id", profile.school_id)
        .order("full_name"),
      reader
        .from("profiles")
        .select("id, full_name")
        .eq("school_id", profile.school_id)
        .eq("role", "parent")
        .order("full_name"),
    ]);
    classes = (clsRes.data as any[]) ?? [];
    const allStudents = (stRes.data as any[]) ?? [];
    students = allStudents.map((s) => ({ id: s.id, full_name: s.full_name, class_id: s.class_id }));

    // Parents : on affiche à côté de chacun le nom de ses enfants, pour que
    // la direction reconnaisse la famille. Les liens viennent de
    // `student_parents` (les deux parents), complétés par `parent_id`.
    const parentRows = ((parRes.data as any[]) ?? []).filter((p) => p.full_name);
    const nameById = new Map<string, string>(allStudents.map((s) => [s.id, s.full_name]));
    const kids = new Map<string, Set<string>>();
    const link = (pid: string, sid: string) => {
      const n = nameById.get(sid);
      if (!n) return;
      if (!kids.has(pid)) kids.set(pid, new Set());
      kids.get(pid)!.add(n);
    };
    allStudents.forEach((s) => s.parent_id && link(s.parent_id, s.id));
    if (parentRows.length > 0) {
      const { data: sp } = await reader
        .from("student_parents")
        .select("parent_id, student_id")
        .in("parent_id", parentRows.map((p) => p.id));
      ((sp as any[]) ?? []).forEach((r) => link(r.parent_id, r.student_id));
    }
    parents = parentRows.map((p) => ({
      id: p.id,
      full_name: p.full_name,
      children: Array.from(kids.get(p.id) ?? []),
    }));
  }

  return (
    <div className="space-y-5">
      <Realtime tables={["messages"]} />
      <TopBar
        subtitle={
          isDirector
            ? st("page.messages.subtitle.director")
            : st("page.messages.subtitle.user")
        }
        title={st("page.messages.title")}
        icon={<MessagesSquare className="h-5 w-5" />}
        accent="from-blue-500 to-blue-700"
      />

      {isDirector && (
        <MessageComposer classes={classes} students={students} parents={parents} />
      )}

      {conversations.length === 0 ? (
        <div className="card flex flex-col items-center gap-2 px-4 py-10 text-slate-400">
          <Inbox className="h-6 w-6" />
          <p className="text-sm">{st("msg.emptyConversations")}</p>
        </div>
      ) : (
        <ul className="card divide-y divide-slate-100">
          {conversations.map((c) => {
            const partnerName =
              partnerById.get(c.partnerId) ?? "Utilisateur";
            const m = c.lastMessage;
            const youSent = m.sender_id === profile.id;
            return (
              <li key={c.partnerId}>
                <Link
                  href={`/messages/${c.partnerId}`}
                  className="flex items-start gap-3 p-4 active:bg-slate-50"
                >
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-seyes text-sm font-semibold text-encre">
                    {initials(partnerName)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <p
                        className={`truncate text-sm ${
                          c.unreadCount > 0
                            ? "font-bold text-slate-900"
                            : "font-semibold text-slate-800"
                        }`}
                      >
                        {partnerName}
                      </p>
                      <span className="shrink-0 text-[11px] text-slate-400">
                        {timeAgo(m.created_at, getServerLocale())}
                      </span>
                    </div>
                    <p
                      className={`mt-0.5 truncate text-xs ${
                        c.unreadCount > 0
                          ? "font-medium text-slate-800"
                          : "text-slate-500"
                      }`}
                    >
                      {youSent ? st("msg.yousent") : ""}
                      {m.subject ?? m.body}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-slate-400">
                      {m.body}
                    </p>
                  </div>
                  {c.unreadCount > 0 && (
                    <span className="mt-2 inline-flex h-5 min-w-[20px] items-center justify-center rounded-[3px] bg-bleu px-1.5 text-[10px] font-semibold text-white">
                      {c.unreadCount > 9 ? "9+" : c.unreadCount}
                    </span>
                  )}
                  <ChevronRight className="mt-2 h-4 w-4 shrink-0 text-slate-300" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

