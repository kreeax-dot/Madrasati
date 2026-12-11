"use client";

import { localeTag } from "@/lib/i18n/locales";
import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { useTranslation } from "@/lib/i18n/LanguageProvider";
import type { DictionaryKey } from "@/lib/i18n/dictionary";
import { SCHOOL_WEEK } from "@/lib/week";
import { SubjectDot } from "@/components/ui/SubjectDot";
import { cn } from "@/lib/utils";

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
 *
 * UNE SEULE SEMAINE, LA MÊME TOUTE L'ANNÉE
 *
 * Confirmé par les écoles : l'emploi du temps ne varie pas d'une semaine à
 * l'autre. La grille affiche donc la semaine en cours, avec ses dates et
 * ses examens, et rien d'autre.
 *
 * Les flèches de navigation existaient un temps. Elles ne changeaient que
 * les dates et les examens — jamais les cours, puisqu'ils se répètent — et
 * laissaient donc croire à une variation qui n'existe pas. Le mécanisme
 * reste en place derrière `allowWeekNav` : si une école demande un jour à
 * consulter les semaines à venir, c'est un booléen à passer, pas une
 * fonctionnalité à réécrire.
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

/**
 * Charte v40 : plus de couleur par JOUR (orange le dimanche, rose le lundi…).
 * La couleur appartient aux MATIÈRES, en petit carré — c'est elle qui aide à
 * lire une grille, pas le jour, déjà écrit en tête de colonne.
 */

/** Vue choisie. `auto` = Jour sur téléphone, Semaine sur ordinateur. */
type View = "auto" | "day" | "week";

export type WeekExam = {
  id: string;
  subject: string;
  /** Format YYYY-MM-DD. */
  exam_date: string;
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

const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const hh = (t: string) =>
  `${t.slice(0, 2)}h${t.slice(3, 5) === "00" ? "" : t.slice(3, 5)}`;

const pad2 = (n: number) => String(n).padStart(2, "0");
const dateKey = (d: Date) =>
  `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

/** Journée par défaut quand l'école n'a encore aucun cours. */
const DEFAULT_FIRST = 8;
const DEFAULT_LAST = 16; // dernière ligne : 16 h → 17 h

export function ScheduleViewer({
  schedules,
  todayIso,
  exams = [],
  onPickSlot,
  allowWeekNav = false,
}: {
  schedules: Slot[];
  /** Date du jour calculée côté serveur — l'hydratation doit concorder. */
  todayIso: string;
  /** Examens de la classe affichée, toutes semaines confondues. */
  exams?: WeekExam[];
  /** Directeur : cliquer une case vide pour y poser un cours. */
  onPickSlot?: (day: number, startHour: number) => void;
  /**
   * Affiche les flèches de semaine. Faux par défaut : l'emploi du temps est
   * le même toute l'année, et proposer de naviguer laisserait croire le
   * contraire. Le calcul reste là pour le jour où une école en aura besoin.
   */
  allowWeekNav?: boolean;
}) {
  const { t, locale } = useTranslation();
  const [weekOffset, setWeekOffset] = useState(0);
  const [view, setView] = useState<View>("auto");

  // Jour affiché en vue Jour : aujourd'hui si c'est un jour d'école, sinon
  // le dimanche — le week-end, on prépare la semaine qui vient.
  const todayDow = useMemo(() => {
    const [y, m, d] = todayIso.split("-").map(Number);
    return new Date(y, m - 1, d, 12).getDay();
  }, [todayIso]);
  const [day, setDay] = useState<number>(
    (WEEK_DAYS as readonly number[]).includes(todayDow) ? todayDow : WEEK_DAYS[0],
  );

  // L'heure n'est lue qu'APRÈS le montage : rendue côté serveur puis côté
  // navigateur, une heure calculée au rendu ferait diverger les deux.
  const [nowMin, setNowMin] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => {
      const n = new Date();
      setNowMin(n.getHours() * 60 + n.getMinutes());
    };
    tick();
    const id = setInterval(tick, 60_000);
    return () => clearInterval(id);
  }, []);

  const dateLocale = localeTag(locale);

  /** Dimanche de la semaine affichée — premier jour de la semaine scolaire. */
  const weekStart = useMemo(() => {
    const [y, m, d] = todayIso.split("-").map(Number);
    const base = new Date(y, m - 1, d, 12);
    base.setDate(base.getDate() - base.getDay() + weekOffset * 7);
    return base;
  }, [todayIso, weekOffset]);

  const dayDates = useMemo(
    () =>
      WEEK_DAYS.map((d) => {
        const date = new Date(weekStart.getTime() + d * 86400000);
        return { day: d, date, key: dateKey(date) };
      }),
    [weekStart],
  );

  /** Examens tombant dans la semaine affichée, rangés par jour. */
  const examsByDay = useMemo(() => {
    const map = new Map<number, WeekExam[]>();
    for (const { day, key } of dayDates) {
      const hits = exams.filter((e) => e.exam_date === key);
      if (hits.length > 0) map.set(day, hits);
    }
    return map;
  }, [exams, dayDates]);

  const todayKey = todayIso;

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

  const fmt = (d: Date, opts: Intl.DateTimeFormatOptions) =>
    d.toLocaleDateString(dateLocale, { ...opts, numberingSystem: "latn" } as Intl.DateTimeFormatOptions);
  const weekLabel = `${weekStart.getDate()} → ${fmt(
    new Date(weekStart.getTime() + 4 * 86400000),
    { day: "numeric", month: "short" },
  )}`;

  /** Lignes de la vue Jour : les cours, et les heures libres entre eux. */
  const dayRows = useMemo(() => {
    type Row =
      | { kind: "slot"; slot: Slot }
      | { kind: "free"; hour: number; until: number; pause: boolean };
    const rows: Row[] = [];
    for (const h of hours) {
      const here = cells.get(`${h}:${day}`) ?? [];
      if (here.length > 0) {
        here.forEach((slot) => rows.push({ kind: "slot", slot }));
        continue;
      }
      // Heure couverte par un cours commencé plus tôt (10 h 30 → 11 h 30) :
      // rien à afficher, la ligne du dessus la porte déjà.
      const covered = Array.from(cells.entries()).some(([k, arr]) => {
        const [, d] = k.split(":").map(Number);
        if (d !== day) return false;
        return arr.some((s) => {
          const endM = Number(s.end_time.slice(3, 5));
          const lastRow = endM > 0 ? hourOf(s.end_time) : hourOf(s.end_time) - 1;
          return hourOf(s.start_time) < h && lastRow >= h;
        });
      });
      if (covered) continue;
      const prev = rows[rows.length - 1];
      // Pour qui consulte, des heures libres qui se suivent ne font qu'UNE
      // ligne : « Pause · jusqu'à 13h ». Le directeur, lui, garde une ligne
      // par heure — chacune est une case où poser un cours.
      if (!onPickSlot && prev && prev.kind === "free" && prev.until === h) {
        prev.until = h + 1;
        continue;
      }
      rows.push({ kind: "free", hour: h, until: h + 1, pause: emptyHours.has(h) });
    }
    return rows;
  }, [hours, cells, day, emptyHours, onPickSlot]);

  const selectedDate = dayDates.find((d) => d.day === day);
  const isToday = selectedDate?.key === todayKey;
  const dayExams = examsByDay.get(day) ?? [];
  const showDay = view === "day";
  const showWeek = view === "week";

  // Bouton de bascule : en mode `auto`, l'état « actif » suit la largeur
  // d'écran par CSS (Jour actif sur téléphone, Semaine à partir de lg).
  const toggleClass = (which: "day" | "week") => {
    const on = "bg-encre text-white";
    const off = "bg-white text-texte-2 hover:text-encre";
    if (view === "auto") {
      return which === "day"
        ? `${on} lg:bg-white lg:text-texte-2`
        : `${off} lg:bg-encre lg:text-white`;
    }
    return view === which ? on : off;
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        {allowWeekNav ? (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setWeekOffset((v) => v - 1)}
              className="btn-ghost px-2 py-1.5"
              aria-label="Semaine précédente"
            >
              <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
            </button>
            <p className="px-1 text-xs font-semibold uppercase tracking-[0.08em] text-texte-2">
              {weekLabel}
            </p>
            <button
              type="button"
              onClick={() => setWeekOffset((v) => v + 1)}
              className="btn-ghost px-2 py-1.5"
              aria-label="Semaine suivante"
            >
              <ChevronRight className="h-4 w-4 rtl:rotate-180" />
            </button>
          </div>
        ) : (
          // Sans navigation, on situe quand même la semaine : les dates et
          // les examens affichés sont ceux-là.
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-texte-2">
            {weekLabel}
          </p>
        )}

        <div className="inline-flex shrink-0 overflow-hidden rounded-md border border-trait text-xs font-semibold">
          <button
            type="button"
            onClick={() => setView("day")}
            className={cn("px-3 py-1.5 transition", toggleClass("day"))}
          >
            {t("schedule.viewDay")}
          </button>
          <button
            type="button"
            onClick={() => setView("week")}
            className={cn("border-s border-trait px-3 py-1.5 transition", toggleClass("week"))}
          >
            {t("schedule.viewWeek")}
          </button>
        </div>
      </div>

      {/* ── VUE JOUR ───────────────────────────────────────────────── */}
      <div className={cn("space-y-3", showWeek ? "hidden" : showDay ? "" : "lg:hidden")}>
        <div className="grid grid-cols-5 gap-1.5">
          {dayDates.map(({ day: d, date, key }) => {
            const active = d === day;
            const hasExam = examsByDay.has(d);
            return (
              <button
                key={d}
                type="button"
                onClick={() => setDay(d)}
                aria-pressed={active}
                className={cn(
                  "relative flex flex-col items-center rounded-md border py-1.5 transition",
                  active
                    ? "border-encre bg-encre text-white"
                    : key === todayKey
                      ? "border-encre/40 bg-white text-encre"
                      : "border-trait bg-white text-texte",
                )}
              >
                <span
                  className={cn(
                    "text-[11px]",
                    active ? "text-white/80" : "text-texte-2",
                  )}
                >
                  {fmt(date, { weekday: "short" })
                    .replace(".", "")
                    .replace(/^./, (c) => c.toUpperCase())}
                </span>
                <span className="text-[17px] font-semibold leading-tight tabular-nums">
                  {date.getDate()}
                </span>
                {hasExam && (
                  <span
                    aria-hidden
                    className="absolute end-1 top-1 h-1.5 w-1.5 rounded-[2px] bg-marge"
                  />
                )}
              </button>
            );
          })}
        </div>

        {dayExams.length > 0 && (
          <div className="flex items-center gap-2 rounded-md bg-marge-bg px-3 py-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-marge">
              {t(dayExams.length > 1 ? "schedule.exams" : "schedule.exam")}
            </span>
            <span className="truncate text-sm text-texte">
              {dayExams.map((e) => e.subject).join(" · ")}
            </span>
          </div>
        )}

        {dayRows.length === 0 ||
        dayRows.every((r) => r.kind === "free") && !onPickSlot ? (
          <div className="card px-4 py-10 text-center text-sm text-texte-2">
            {t("schedule.noCourse")}
          </div>
        ) : (
          <ul className="card divide-y divide-trait overflow-hidden">
            {dayRows.map((r, i) => {
              if (r.kind === "free") {
                // Une heure libre en fin de journée n'est pas une pause.
                const label = r.pause ? t("schedule.pause") : "";
                return (
                  <li key={`f${r.hour}`} className="flex items-stretch bg-slate-50">
                    <span className="w-14 shrink-0 border-e border-trait px-3 py-2 text-[11px] tabular-nums text-slate-400">
                      {pad2(r.hour)}h
                    </span>
                    {onPickSlot ? (
                      <button
                        type="button"
                        onClick={() => onPickSlot(day, r.hour)}
                        className="flex flex-1 items-center gap-1.5 px-3 py-2 text-xs text-slate-400 transition hover:bg-seyes hover:text-encre"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        {label ? `${label} · ` : ""}
                        {t("schedule.addAt")}
                      </button>
                    ) : (
                      <span className="px-3 py-2 text-xs text-slate-400">
                        {label}
                        {label && r.until > r.hour + 1
                          ? ` · ${t("schedule.until")} ${pad2(r.until)}h`
                          : ""}
                      </span>
                    )}
                  </li>
                );
              }
              const sl = r.slot;
              const live =
                isToday &&
                nowMin !== null &&
                nowMin >= toMin(sl.start_time) &&
                nowMin < toMin(sl.end_time);
              return (
                <li key={`${sl.id}-${i}`} className={cn("flex items-stretch", live && "bg-seyes")}>
                  <span className="flex w-14 shrink-0 flex-col border-e border-marge/40 px-3 py-2.5 text-[11px] font-semibold leading-snug tabular-nums text-marge">
                    <span>{hh(sl.start_time)}</span>
                    <span className="font-normal opacity-70">{hh(sl.end_time)}</span>
                  </span>
                  <span className="flex min-w-0 flex-1 items-center justify-between gap-2 px-3 py-2.5">
                    <span className="min-w-0">
                      <span className="flex items-center gap-2 text-sm font-semibold text-texte">
                        <SubjectDot subject={sl.subject} />
                        <span className="truncate">{sl.subject}</span>
                      </span>
                      {(sl.teacher || live) && (
                        <span className="mt-0.5 block truncate ps-4 text-xs text-texte-2">
                          {sl.teacher}
                          {live && sl.teacher ? " · " : ""}
                          {live ? t("schedule.inProgress").toLowerCase() : ""}
                        </span>
                      )}
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* ── VUE SEMAINE ────────────────────────────────────────────── */}
      <div className={cn(showDay ? "hidden" : showWeek ? "" : "hidden lg:block")}>
      <div className="-mx-5 overflow-x-auto px-5 pb-2 lg:mx-0 lg:px-0">
      <div className="min-w-[680px] overflow-hidden rounded-xl border border-trait bg-white">
        {/* En-tête : colonne des heures, puis un jour par colonne. */}
        <div className="grid grid-cols-[4.5rem_repeat(5,minmax(0,1fr))] border-b border-trait">
          <div className="border-e border-marge/40" />
          {dayDates.map(({ day: d, date, key }) => (
            <div
              key={d}
              className={cn(
                "px-2 py-2 text-center",
                key === todayKey ? "bg-seyes text-encre" : "text-texte",
              )}
            >
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em]">
                {t(DAY_KEYS[d])}
              </p>
              <p className="text-[11px] tabular-nums text-texte-2">
                {fmt(date, { day: "numeric", month: "short" })}
              </p>
            </div>
          ))}
        </div>

        {/* Bande des examens : ce qui distingue vraiment une semaine d'une
            autre. Elle ne s'affiche que s'il y en a. */}
        {examsByDay.size > 0 && (
          <div className="grid grid-cols-[4.5rem_repeat(5,minmax(0,1fr))] divide-x divide-trait border-b border-trait bg-marge-bg/60 rtl:divide-x-reverse">
            <div className="flex items-center justify-center px-1 py-2 text-center text-[10px] font-semibold uppercase tracking-[0.08em] text-marge">
              {t("schedule.exams")}
            </div>
            {WEEK_DAYS.map((d) => (
              <div key={d} className="space-y-1 p-1">
                {(examsByDay.get(d) ?? []).map((e) => (
                  <div
                    key={e.id}
                    className="flex items-center gap-1.5 rounded bg-white px-1.5 py-1 text-[11px] font-semibold text-texte"
                  >
                    <SubjectDot subject={e.subject} />
                    <span className="truncate">{e.subject}</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}

        <div className="divide-y divide-trait">
          {hours.map((h) => {
            const isPause = emptyHours.has(h);
            return (
              <div
                key={h}
                className="grid grid-cols-[4.5rem_repeat(5,minmax(0,1fr))] divide-x divide-trait rtl:divide-x-reverse"
              >
                <div
                  className={cn(
                    "flex items-center justify-center border-e border-marge/40 px-1 py-2 text-center text-[11px] font-semibold tabular-nums",
                    isPause ? "bg-slate-50 text-slate-400" : "text-marge",
                  )}
                >
                  {pad2(h)}h
                  <span className="mx-0.5 opacity-40">–</span>
                  {pad2(h + 1)}h
                </div>

                {WEEK_DAYS.map((d) => {
                  const slots = cells.get(`${h}:${d}`) ?? [];
                  return (
                    <div
                      key={d}
                      className={cn("min-h-[3.25rem] p-1", isPause && "bg-slate-50")}
                    >
                      {slots.length === 0 && onPickSlot ? (
                        // Poser un cours là où on le regarde : le directeur
                        // choisit le créneau dans la grille au lieu de le
                        // retrouver dans deux menus déroulants.
                        <button
                          type="button"
                          onClick={() => onPickSlot(d, h)}
                          className="flex h-full min-h-[2.5rem] w-full items-center justify-center rounded text-slate-300 transition hover:bg-seyes hover:text-encre"
                          aria-label={`${t("schedule.addAt")} — ${t(DAY_KEYS[d])} ${h}h`}
                        >
                          {isPause ? (
                            <span className="text-[10px]">{t("schedule.pause")}</span>
                          ) : (
                            <Plus className="h-3.5 w-3.5" />
                          )}
                        </button>
                      ) : isPause && slots.length === 0 ? (
                        <p className="flex h-full items-center justify-center text-[10px] text-slate-400">
                          {t("schedule.pause")}
                        </p>
                      ) : (
                        slots.map((sl) => (
                          <div key={sl.id} className="rounded px-1.5 py-1">
                            <p className="flex items-center gap-1.5 truncate text-[12px] font-semibold leading-tight text-texte">
                              <SubjectDot subject={sl.subject} />
                              <span className="truncate">{sl.subject}</span>
                            </p>
                            {/* L'horaire n'apparaît que s'il ne coïncide pas
                                avec la ligne : un cours de 9 h 15 à 10 h 15
                                doit l'afficher, sans quoi on le lirait comme
                                une heure pleine. */}
                            {!fillsItsRow(sl) && (
                              <p className="ps-3.5 text-[10px] tabular-nums text-texte-2">
                                {sl.start_time.slice(0, 5)}–{sl.end_time.slice(0, 5)}
                              </p>
                            )}
                            {sl.teacher && (
                              <p className="truncate ps-3.5 text-[10px] text-texte-2">
                                {sl.teacher}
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
      </div>
    </div>
  );
}
