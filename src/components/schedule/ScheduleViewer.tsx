"use client";

import { useMemo } from "react";
import { User } from "lucide-react";
import { useTranslation } from "@/lib/i18n/LanguageProvider";
import type { DictionaryKey } from "@/lib/i18n/dictionary";
import { SCHOOL_WEEK } from "@/lib/week";

/**
 * Emploi du temps en grille horaire.
 *
 * Auparavant : une colonne par jour, les cours empilés dedans. On voyait
 * bien la journée, mais pas l'heure — deux colonnes voisines n'étaient pas
 * alignées, donc impossible de lire « que fait-on mardi à 10 h » sans
 * compter les cases.
 *
 * Désormais les heures forment la colonne de gauche et chaque cours occupe
 * la case de son créneau. Une ligne = une heure, lisible en travers.
 *
 * LES HEURES VIENNENT DES DONNÉES, pas d'un réglage. Une école qui commence
 * à 7 h 30 obtient une grille qui commence à 7 h, sans que personne ait à la
 * configurer — et un réglage séparé finirait de toute façon par diverger de
 * l'emploi du temps réel.
 */

const WEEK_DAYS = SCHOOL_WEEK;
const DAY_KEYS: Record<number, DictionaryKey> = {
  0: "day.0",
  1: "day.1",
  2: "day.2",
  3: "day.3",
  4: "day.4",
  5: "day.5",
  6: "day.6",
};

// Un accent par jour, conservé de la version précédente : c'est le repère
// visuel auquel l'écran des examens s'aligne déjà.
const DAY_COLORS: Record<number, { bg: string; chip: string; ring: string }> = {
  0: { bg: "bg-orange-400", chip: "bg-orange-50 text-orange-900", ring: "ring-orange-200" },
  1: { bg: "bg-pink-400", chip: "bg-pink-50 text-pink-900", ring: "ring-pink-200" },
  2: { bg: "bg-amber-400", chip: "bg-amber-50 text-amber-900", ring: "ring-amber-200" },
  3: { bg: "bg-emerald-400", chip: "bg-emerald-50 text-emerald-900", ring: "ring-emerald-200" },
  4: { bg: "bg-sky-400", chip: "bg-sky-50 text-sky-900", ring: "ring-sky-200" },
  5: { bg: "bg-slate-300", chip: "bg-slate-50 text-slate-900", ring: "ring-slate-200" },
  6: { bg: "bg-slate-300", chip: "bg-slate-50 text-slate-900", ring: "ring-slate-200" },
};

type Slot = {
  id: string;
  class_id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  subject: string;
  teacher: string | null;
  room: string | null;
};

/** Heure de début d'un créneau, en nombre : « 09:15:00 » → 9. */
const hourOf = (t: string) => Number(t.slice(0, 2));

/**
 * Le créneau remplit-il exactement sa ligne ?
 *
 * Vrai pour 08:00→09:00, faux pour 09:15→10:15 ou 10:30→11:30. Dans le
 * premier cas la colonne de gauche dit déjà tout ; dans les autres, taire
 * l'horaire ferait lire « 9 h – 10 h » un cours qui commence à 9 h 15.
 */
function fillsItsRow(s: Slot): boolean {
  return (
    s.start_time.slice(3, 5) === "00" &&
    s.end_time.slice(3, 5) === "00" &&
    hourOf(s.end_time) === hourOf(s.start_time) + 1
  );
}

/** Journée par défaut quand l'école n'a encore aucun cours. */
const DEFAULT_FIRST = 8;
const DEFAULT_LAST = 16; // dernière ligne : 16 h → 17 h

export function ScheduleViewer({ schedules }: { schedules: Slot[] }) {
  const { t } = useTranslation();

  const { hours, cells, emptyHours } = useMemo(() => {
    const visible = schedules.filter((s) =>
      WEEK_DAYS.includes(s.day_of_week as any),
    );

    // Amplitude de la journée, déduite des cours réels.
    let first = DEFAULT_FIRST;
    let last = DEFAULT_LAST;
    if (visible.length > 0) {
      const starts = visible.map((s) => hourOf(s.start_time));
      const ends = visible.map((s) => {
        const h = hourOf(s.end_time);
        const m = Number(s.end_time.slice(3, 5));
        // Un cours qui finit à 11:30 occupe encore la ligne de 11 h.
        return m > 0 ? h : h - 1;
      });
      first = Math.min(...starts);
      last = Math.max(...ends);
    }
    if (last < first) last = first;

    const hours: number[] = [];
    for (let h = first; h <= last; h++) hours.push(h);

    // Une case par (heure, jour).
    const cells = new Map<string, Slot[]>();
    for (const s of visible) {
      const key = `${hourOf(s.start_time)}:${s.day_of_week}`;
      const arr = cells.get(key) ?? [];
      arr.push(s);
      cells.set(key, arr);
    }
    for (const arr of Array.from(cells.values())) {
      arr.sort((a, b) => a.start_time.localeCompare(b.start_time));
    }

    /**
     * Heures réellement libres — la pause déjeuner se détecte toute seule.
     *
     * Le test porte sur le CHEVAUCHEMENT, pas sur l'heure de début. Un cours
     * de 10 h 30 à 11 h 30 s'affiche dans la ligne de 10 h, mais il occupe
     * encore celle de 11 h : la marquer « Pause » dirait le contraire de la
     * réalité. Cette ligne reste donc vide, sans étiquette — elle se lit
     * comme la suite du cours au-dessus.
     */
    const covered = new Set<number>();
    for (const s of visible) {
      const start = hourOf(s.start_time);
      const endH = hourOf(s.end_time);
      const endM = Number(s.end_time.slice(3, 5));
      const lastRow = endM > 0 ? endH : endH - 1;
      for (let h = start; h <= lastRow; h++) covered.add(h);
    }
    const emptyHours = new Set(hours.filter((h) => !covered.has(h)));

    return { hours, cells, emptyHours };
  }, [schedules]);

  return (
    <div className="-mx-5 overflow-x-auto px-5 pb-2">
      <div className="min-w-[680px] overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-soft">
        {/* En-tête : colonne des heures, puis un jour par colonne. */}
        <div className="grid grid-cols-[4.5rem_repeat(5,1fr)]">
          <div className="bg-slate-50" />
          {WEEK_DAYS.map((d) => (
            <div
              key={d}
              className={`${DAY_COLORS[d].bg} px-2 py-2 text-center text-[11px] font-bold uppercase tracking-wider text-white`}
            >
              {t(DAY_KEYS[d])}
            </div>
          ))}
        </div>

        <div className="divide-y divide-slate-100">
          {hours.map((h) => {
            const isPause = emptyHours.has(h);
            return (
              <div
                key={h}
                className="grid grid-cols-[4.5rem_repeat(5,1fr)] divide-x divide-slate-100"
              >
                <div
                  className={`flex items-center justify-center px-1 py-2 text-center text-[11px] font-semibold tabular-nums ${
                    isPause ? "bg-slate-100 text-slate-400" : "bg-slate-50 text-slate-600"
                  }`}
                >
                  {String(h).padStart(2, "0")}h
                  <span className="text-slate-300">–</span>
                  {String(h + 1).padStart(2, "0")}h
                </div>

                {WEEK_DAYS.map((d) => {
                  const slots = cells.get(`${h}:${d}`) ?? [];
                  const color = DAY_COLORS[d];
                  return (
                    <div
                      key={d}
                      className={`min-h-[3.25rem] p-1 ${
                        isPause ? "bg-slate-50/60" : ""
                      }`}
                    >
                      {isPause && slots.length === 0 ? (
                        <p className="flex h-full items-center justify-center text-[10px] text-slate-300">
                          Pause
                        </p>
                      ) : (
                        slots.map((s) => (
                          <div
                            key={s.id}
                            className={`rounded-lg ${color.chip} px-1.5 py-1 ring-1 ${color.ring}`}
                          >
                            <p className="truncate text-[11px] font-bold leading-tight">
                              {s.subject}
                            </p>
                            {/* L'horaire n'apparaît que s'il ne coïncide pas
                                avec la ligne : le répéter à l'identique dans
                                chaque case encombrerait une grille qui le dit
                                déjà à gauche. Un cours de 9 h 15 à 10 h 15 ou
                                de 10 h 30 à 11 h 30, lui, doit l'afficher —
                                sans quoi on le lirait comme une heure pleine. */}
                            {!fillsItsRow(s) && (
                              <p className="text-[9px] tabular-nums opacity-60">
                                {s.start_time.slice(0, 5)}–{s.end_time.slice(0, 5)}
                              </p>
                            )}
                            {s.teacher && (
                              <p className="mt-0.5 flex items-center gap-0.5 truncate text-[9px] opacity-70">
                                <User className="h-2 w-2 shrink-0" />
                                {s.teacher}
                              </p>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
