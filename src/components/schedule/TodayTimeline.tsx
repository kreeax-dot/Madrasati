import { subjectColor } from "@/lib/subject-color";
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

  // v51 : une carte par cours, avec le liseré de la couleur de la matière,
  // comme l'écran d'accueil montré sur le site public.
  return (
    <ul className="space-y-2">
      {rows.map((r, i) => {
        if (r.kind === "pause") {
          return (
            <li
              key={`p${i}`}
              className="flex items-center gap-3 rounded-xl border-[1.5px] border-dashed border-trait px-4 py-2 text-xs text-texte-2"
            >
              <span className="w-10 shrink-0 tabular-nums">{hh(r.from)}</span>
              <span>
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
        const color = subjectColor(s.subject);
        return (
          <li
            key={s.id}
            className={cn(
              "relative flex items-center gap-3 overflow-hidden rounded-xl border-[1.5px] py-2.5 pe-3 ps-4",
              live ? "border-[#C5D2EE] bg-seyes" : "border-trait bg-white",
            )}
          >
            <span aria-hidden className="absolute inset-y-0 start-0 w-1" style={{ backgroundColor: color }} />
            <span className="flex w-10 shrink-0 flex-col text-[11px] font-semibold leading-snug tabular-nums text-texte-2">
              <span>{hh(s.start_time)}</span>
              <span className="font-normal opacity-80">{hh(s.end_time)}</span>
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-bold text-texte">{s.subject}</span>
              {s.teacher && (
                <span className="mt-0.5 block truncate text-xs text-texte-2">{s.teacher}</span>
              )}
            </span>
            {live && (
              <span className="shrink-0 rounded-[6px] bg-white px-2 py-1 text-[10px] font-bold uppercase tracking-[0.06em] text-bleu">
                {inProgressLabel}
              </span>
            )}
            {live && (
              <span aria-hidden className="absolute inset-x-4 bottom-1 h-0.5 overflow-hidden rounded bg-bleu/15">
                <span
                  className="block h-full rounded bg-bleu"
                  style={{
                    width: `${Math.round(
                      ((nowMinutes! - toMin(s.start_time)) /
                        Math.max(1, toMin(s.end_time) - toMin(s.start_time))) *
                        100,
                    )}%`,
                  }}
                />
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
