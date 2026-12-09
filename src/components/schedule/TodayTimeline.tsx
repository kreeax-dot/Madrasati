import { SubjectDot } from "@/components/ui/SubjectDot";
import { cn } from "@/lib/utils";

export type TimelineSlot = {
  id: string;
  start_time: string;
  end_time: string;
  subject: string;
  teacher: string | null;
};

const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const hh = (t: string) => `${t.slice(0, 2)}h${t.slice(3, 5) === "00" ? "" : t.slice(3, 5)}`;

/**
 * La journée, en liste : l'heure dans la marge, la matière, l'enseignant.
 *
 * C'est la vue « Jour » de l'emploi du temps, réutilisée sur l'accueil. Le
 * cours en train de se tenir passe sur fond Séyès avec « En cours » : c'est
 * l'information qu'un élève ou un parent cherche en ouvrant l'application
 * au milieu de la matinée.
 *
 * `nowMinutes` vient du SERVEUR (heure d'Alger) : calculé dans le navigateur
 * au rendu, il casserait l'hydratation d'un composant rendu des deux côtés.
 * `null` = un autre jour que celui affiché, rien n'est « en cours ».
 */
export function TodayTimeline({
  slots,
  nowMinutes,
  inProgressLabel,
  pauseLabel,
  untilLabel,
}: {
  slots: TimelineSlot[];
  nowMinutes: number | null;
  inProgressLabel: string;
  pauseLabel: string;
  untilLabel: string;
}) {
  const sorted = [...slots].sort((a, b) => a.start_time.localeCompare(b.start_time));

  // Les trous d'au moins 30 minutes entre deux cours deviennent une ligne
  // « Pause » : sans elle, 11 h puis 13 h se lisent comme deux cours collés.
  type Row =
    | { kind: "slot"; slot: TimelineSlot }
    | { kind: "pause"; from: string; to: string };
  const rows: Row[] = [];
  sorted.forEach((s, i) => {
    const prev = sorted[i - 1];
    if (prev && toMin(s.start_time) - toMin(prev.end_time) >= 30) {
      rows.push({ kind: "pause", from: prev.end_time, to: s.start_time });
    }
    rows.push({ kind: "slot", slot: s });
  });

  return (
    <ul className="card divide-y divide-trait overflow-hidden">
      {rows.map((r, i) => {
        if (r.kind === "pause") {
          return (
            <li key={`p${i}`} className="flex items-stretch bg-slate-50">
              <span className="w-14 shrink-0 border-e border-trait px-3 py-2 text-[11px] tabular-nums text-slate-400">
                {hh(r.from)}
              </span>
              <span className="px-3 py-2 text-xs text-slate-400">
                {pauseLabel} · {untilLabel} {hh(r.to)}
              </span>
            </li>
          );
        }
        const s = r.slot;
        const live =
          nowMinutes !== null &&
          nowMinutes >= toMin(s.start_time) &&
          nowMinutes < toMin(s.end_time);
        return (
          <li key={s.id} className={cn("flex items-stretch", live && "bg-seyes")}>
            <span className="flex w-14 shrink-0 flex-col border-e border-marge/40 px-3 py-2.5 text-[11px] font-semibold leading-snug tabular-nums text-marge">
              <span>{hh(s.start_time)}</span>
              <span className="font-normal opacity-70">{hh(s.end_time)}</span>
            </span>
            <span className="flex min-w-0 flex-1 items-center justify-between gap-2 px-3 py-2.5">
              <span className="min-w-0">
                <span className="flex items-center gap-2 text-sm font-semibold text-texte">
                  <SubjectDot subject={s.subject} />
                  <span className="truncate">{s.subject}</span>
                </span>
                {s.teacher && (
                  <span className="mt-0.5 block truncate ps-4 text-xs text-texte-2">
                    {s.teacher}
                  </span>
                )}
              </span>
              {live && (
                <span className="shrink-0 text-[10px] font-semibold uppercase tracking-[0.08em] text-encre">
                  {inProgressLabel}
                </span>
              )}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
