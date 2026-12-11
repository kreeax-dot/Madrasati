"use client";

import { localeTag } from "@/lib/i18n/locales";
import { useMemo, useState } from "react";
import { CalendarRange, ChevronLeft, ChevronRight } from "lucide-react";
import { SubjectDot } from "@/components/ui/SubjectDot";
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
  const { t, locale } = useTranslation();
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

  const label = `${weekStart.toLocaleDateString(localeTag(locale), {
    day: "numeric",
    month: "short",
  })} → ${new Date(weekStart.getTime() + 4 * 86400000).toLocaleDateString(
    localeTag(locale),
    { day: "numeric", month: "short" },
  )}`;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setWeekOffset((v) => v - 1)}
          className="btn-ghost px-3 py-2"
          aria-label={t("exam.prevWeek")}
        >
          <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
        </button>

        <div className="min-w-0 text-center">
          <p className="truncate text-sm font-semibold text-slate-900">{label}</p>
          <p className="text-[11px] text-slate-400">
            {weekOffset === 0
              ? t("exam.thisWeek")
              : weekOffset === 1
                ? t("exam.nextWeek")
                : `${total} ${t(total > 1 ? "exam.countMany" : "exam.countOne")}`}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setWeekOffset((v) => v + 1)}
          className="btn-ghost px-3 py-2"
          aria-label={t("exam.nextWeekNav")}
        >
          <ChevronRight className="h-4 w-4 rtl:rotate-180" />
        </button>
      </div>

      <div className="-mx-5 overflow-x-auto px-5 pb-2">
        <div className="grid min-w-[640px] grid-cols-5 gap-2 lg:min-w-0">
          {columns.map(({ day, date, items }) => {
            const isToday = iso(date) === todayIso;
            return (
              <div
                key={day}
                className="overflow-hidden rounded-xl border border-trait bg-white"
              >
                {/* Même en-tête que l'emploi du temps : le jour en capitales,
                    la date dessous, aujourd'hui sur fond Séyès. */}
                <div
                  className={`border-b border-trait px-3 py-2 text-center ${
                    isToday ? "bg-seyes text-encre" : "text-texte"
                  }`}
                >
                  <p className="text-[11px] font-semibold uppercase tracking-[0.08em]">
                    {t(DAY_KEYS[day])}
                  </p>
                  <p className="text-[11px] text-texte-2">
                    {date.toLocaleDateString(localeTag(locale), {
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
                        className="rounded-md border border-trait bg-white px-2 py-2 text-xs"
                      >
                        <p className="flex items-center gap-1.5 font-semibold leading-tight text-texte">
                          <SubjectDot subject={e.subject} />
                          <span className="min-w-0 truncate">{e.subject}</span>
                        </p>
                        {e.className && (
                          <p className="mt-0.5 ps-3.5 text-[10px] text-texte-2">
                            {e.className}
                          </p>
                        )}
                        {e.description && (
                          <p className="mt-1 ps-3.5 text-[10px] leading-snug text-texte-2">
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
          {t("exam.noneThatWeek")}
        </p>
      )}
    </div>
  );
}
