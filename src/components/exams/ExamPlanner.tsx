"use client";

import { useMemo, useState } from "react";
import { CalendarRange, ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslation } from "@/lib/i18n/LanguageProvider";
import type { DictionaryKey } from "@/lib/i18n/dictionary";
import { SCHOOL_WEEK } from "@/lib/week";

/**
 * Planning hebdomadaire des examens.
 *
 * Une liste répond à « qu'est-ce qui arrive ? ». Un parent et un élève se
 * posent une autre question : « qu'est-ce que j'ai cette semaine, et quel
 * jour ? ». La grille de l'emploi du temps y répond d'un coup d'œil, donc
 * les examens reprennent exactement la même — mêmes couleurs par jour,
 * même semaine dimanche-jeudi.
 *
 * Différence avec l'emploi du temps : un créneau se répète chaque semaine,
 * un examen tombe à une date. Il faut donc naviguer de semaine en semaine,
 * et afficher la date sous le nom du jour.
 *
 * `todayIso` vient du serveur et n'est PAS lu depuis `new Date()` au rendu.
 * Un composant client est aussi rendu côté serveur : calculer « aujourd'hui »
 * des deux côtés donne deux semaines différentes selon le fuseau, et React
 * refuse l'hydratation. Une seule source de date, passée en prop.
 */

const DAY_KEYS: Record<number, DictionaryKey> = {
  0: "day.0",
  1: "day.1",
  2: "day.2",
  3: "day.3",
  4: "day.4",
  5: "day.5",
  6: "day.6",
};

// Mêmes accents que l'emploi du temps : les deux écrans doivent se lire
// comme le même objet.
const DAY_COLORS: Record<number, { bg: string; chip: string; ring: string }> = {
  0: { bg: "bg-orange-400", chip: "bg-white text-orange-700", ring: "ring-orange-200" },
  1: { bg: "bg-pink-400", chip: "bg-white text-pink-700", ring: "ring-pink-200" },
  2: { bg: "bg-amber-400", chip: "bg-white text-amber-800", ring: "ring-amber-200" },
  3: { bg: "bg-emerald-400", chip: "bg-white text-emerald-700", ring: "ring-emerald-200" },
  4: { bg: "bg-sky-400", chip: "bg-white text-sky-700", ring: "ring-sky-200" },
  5: { bg: "bg-slate-300", chip: "bg-white text-slate-700", ring: "ring-slate-200" },
  6: { bg: "bg-slate-300", chip: "bg-white text-slate-700", ring: "ring-slate-200" },
};

export type PlannedExam = {
  id: string;
  subject: string;
  exam_date: string;
  description: string | null;
  className?: string | null;
};

/** Dimanche de la semaine contenant `d`, à midi pour éviter les fuseaux. */
function sundayOf(d: Date): Date {
  const copy = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12);
  return new Date(copy.getTime() - copy.getDay() * 86400000);
}

const iso = (d: Date) => {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

export function ExamPlanner({
  exams,
  todayIso,
}: {
  exams: PlannedExam[];
  /** Date du jour au format YYYY-MM-DD, calculée côté serveur. */
  todayIso: string;
}) {
  const { t } = useTranslation();
  const [weekOffset, setWeekOffset] = useState(0);

  const weekStart = useMemo(() => {
    const [y, m, d] = todayIso.split("-").map(Number);
    const base = sundayOf(new Date(y, m - 1, d, 12));
    return new Date(base.getTime() + weekOffset * 7 * 86400000);
  }, [todayIso, weekOffset]);

  /** Date de chaque colonne, et les examens qui y tombent. */
  const columns = useMemo(() => {
    return SCHOOL_WEEK.map((day) => {
      const date = new Date(weekStart.getTime() + day * 86400000);
      const key = iso(date);
      return {
        day,
        date,
        items: exams
          .filter((e) => e.exam_date === key)
          .sort((a, b) => a.subject.localeCompare(b.subject)),
      };
    });
  }, [exams, weekStart]);

  const total = columns.reduce((n, c) => n + c.items.length, 0);

  const label = `${weekStart.toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "short",
  })} → ${new Date(weekStart.getTime() + 4 * 86400000).toLocaleDateString(
    "fr-FR",
    { day: "numeric", month: "short" },
  )}`;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setWeekOffset((v) => v - 1)}
          className="btn-ghost px-3 py-2"
          aria-label="Semaine précédente"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <div className="min-w-0 text-center">
          <p className="truncate text-sm font-semibold text-slate-900">{label}</p>
          <p className="text-[11px] text-slate-400">
            {weekOffset === 0
              ? "Cette semaine"
              : weekOffset === 1
                ? "Semaine prochaine"
                : `${total} examen${total > 1 ? "s" : ""}`}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setWeekOffset((v) => v + 1)}
          className="btn-ghost px-3 py-2"
          aria-label="Semaine suivante"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      <div className="-mx-5 overflow-x-auto px-5 pb-2">
        <div className="grid min-w-[640px] grid-cols-5 gap-2">
          {columns.map(({ day, date, items }) => {
            const color = DAY_COLORS[day];
            return (
              <div
                key={day}
                className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-soft"
              >
                <div className={`${color.bg} px-3 py-2 text-center text-white`}>
                  <p className="text-[11px] font-bold uppercase tracking-wider">
                    {t(DAY_KEYS[day])}
                  </p>
                  <p className="text-[10px] opacity-90">
                    {date.toLocaleDateString("fr-FR", {
                      day: "numeric",
                      month: "short",
                    })}
                  </p>
                </div>
                <div className="min-h-[200px] space-y-1.5 p-2">
                  {items.length === 0 ? (
                    <p className="py-6 text-center text-[10px] text-slate-300">—</p>
                  ) : (
                    items.map((e) => (
                      <div
                        key={e.id}
                        className={`rounded-xl ${color.chip} px-2 py-2 text-xs shadow-soft ring-1 ${color.ring}`}
                      >
                        <p className="font-bold leading-tight">{e.subject}</p>
                        {e.className && (
                          <p className="mt-0.5 text-[10px] opacity-70">
                            {e.className}
                          </p>
                        )}
                        {e.description && (
                          <p className="mt-1 text-[10px] leading-snug opacity-80">
                            {e.description}
                          </p>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {total === 0 && (
        <p className="flex items-center justify-center gap-2 text-center text-xs text-slate-400">
          <CalendarRange className="h-3.5 w-3.5" />
          Aucun examen cette semaine-là.
        </p>
      )}
    </div>
  );
}
