import { localeTag } from "@/lib/i18n/locales";
import { getServerLocale } from "@/lib/i18n/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Lock } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth";
import { initials } from "@/lib/utils";
import { Realtime } from "@/components/Realtime";
import { ThreadComposer } from "@/components/messages/ThreadComposer";
import { markMessageRead } from "@/app/actions/director";
import { resolvePartners } from "@/lib/partners";
import { st } from "@/lib/i18n/server";

export default async function MessageThreadPage({
  params,
}: {
  params: { partnerId: string };
}) {
  const { profile } = await requireRole(["director", "parent", "student"]);
  const supabase = createClient();

  // Lecture par `resolvePartners` et non par le client utilisateur : la RLS
  // interdit à un élève ou un parent de lire le profil du directeur, ce qui
  // faisait conclure à tort « page introuvable ».
  const partners = await resolvePartners([params.partnerId]);
  const partner = partners.get(params.partnerId);
  if (!partner) notFound();
  // Le cloisonnement entre écoles reste vérifié ici, explicitement.
  if (profile.school_id && partner.school_id !== profile.school_id) {
    notFound();
  }

  // Fetch all messages between current user and partner (both directions).
  const { data: messagesRaw } = await supabase
    .from("messages")
    // `select("*")` et non une liste de colonnes : `allow_reply` arrive avec
    // la migration v17, et une colonne absente ferait échouer toute la
    // requête — donc un fil vide, sans explication.
    .select("*")
    .or(
      `and(sender_id.eq.${profile.id},recipient_id.eq.${params.partnerId}),and(sender_id.eq.${params.partnerId},recipient_id.eq.${profile.id})`,
    )
    .order("created_at", { ascending: true });

  const messages = (messagesRaw as any[]) ?? [];

  // Server-side fire-and-forget: mark every unread message received from
  // this partner as read. We don't await across the whole list (small N).
  const unreadIds = messages
    .filter((m) => m.sender_id === params.partnerId && !m.read_at)
    .map((m) => m.id);
  if (unreadIds.length > 0) {
    // Each call is itself fire-and-forget — failures are logged inside the
    // action and don't break the page render.
    Promise.allSettled(unreadIds.map((id) => markMessageRead(id))).catch(
      () => undefined,
    );
  }

  const partnerName = partner.full_name;

  /**
   * Le fil est-il ouvert à la réponse ?
   *
   * Un directeur peut toujours écrire. Pour une famille, la règle est portée
   * par le dernier message reçu : si le directeur l'a envoyé en
   * « information », il n'attend pas de réponse. `allow_reply` absent —
   * migration v17 pas encore passée — vaut autorisé.
   */
  const lastFromPartner = [...messages]
    .reverse()
    .find((m) => m.sender_id === params.partnerId);
  const canReply =
    profile.role === "director" || lastFromPartner?.allow_reply !== false;

  // TEMPORAIRE — tournage de la vidéo v55 (20 déc. 2026) : la réponse de
  // Karim Saïdi (compte parent de démo) est pré-remplie tant que le dernier
  // message du fil vient de la direction. À RETIRER après le tournage.
  const lastMessage = messages[messages.length - 1];
  const demoDraft =
    profile.id === "054839e2-5e14-4b18-a6d2-0d147384a69e" &&
    lastMessage?.sender_id === params.partnerId
      ? "Bonjour, oui je serai présent. Merci pour l'invitation."
      : undefined;

  return (
    <div className="thread-h flex flex-col">
      <Realtime tables={["messages"]} />

      <header className="flex items-center gap-3 pb-3">
        <Link
          href="/messages"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white shadow-soft border border-slate-100 text-slate-600"
          aria-label={st("generic.return")}
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-seyes text-sm font-semibold text-encre">
          {initials(partnerName)}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-base font-bold text-slate-900">
            {partnerName}
          </p>
          <p className="truncate text-[11px] uppercase tracking-wider text-slate-400">
            {partner.role === "director"
              ? st("role.director")
              : partner.role === "parent"
                ? st("role.parent")
                : st("role.student")}
          </p>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto rounded-2xl border border-slate-100 bg-white p-3 space-y-2">
        {messages.length === 0 ? (
          <div className="flex h-full items-center justify-center px-4 text-center text-sm text-slate-400">
            {st("msg.threadEmpty")}
          </div>
        ) : (
          messages.map((m) => {
            const mine = m.sender_id === profile.id;
            return (
              <div
                key={m.id}
                className={`flex ${mine ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[80%] rounded-2xl px-3 py-2 text-sm whitespace-pre-wrap break-words ${
                    mine
                      ? "bg-brand-600 text-white"
                      : "bg-slate-100 text-slate-900"
                  }`}
                >
                  {m.body}
                  <p
                    className={`mt-1 text-[10px] ${
                      mine ? "text-white/70" : "text-slate-400"
                    }`}
                  >
                    {new Date(m.created_at).toLocaleTimeString(localeTag(getServerLocale()), {
                      // Le serveur est en UTC : sans fuseau, une heure de retard.
                      timeZone: "Africa/Algiers",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="pt-3">
        {canReply ? (
          <ThreadComposer partnerId={params.partnerId} initialBody={demoDraft} />
        ) : (
          <div className="flex items-center justify-center gap-2 rounded-2xl bg-slate-100 px-4 py-3 text-center text-xs leading-relaxed text-slate-500">
            <Lock className="h-3.5 w-3.5 shrink-0" />
            {st("msg.noReply")}
          </div>
        )}
      </div>
    </div>
  );
}
