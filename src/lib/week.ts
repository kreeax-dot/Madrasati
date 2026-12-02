/**
 * The Algerian school week.
 *
 * `day_of_week` is stored Postgres-style: 0 = Sunday … 6 = Saturday.
 * Schools in Algeria run **Sunday to Thursday**; Friday and Saturday are the
 * weekend. Keep every weekly view (schedule, canteen, …) on this constant so
 * they can never drift apart again — the canteen editor used to offer
 * Monday→Friday while the schedule showed Sunday→Thursday, so the menu for
 * Sunday was unreachable and a Friday menu could be published for a day with
 * no classes.
 */
export const SCHOOL_WEEK = [0, 1, 2, 3, 4] as const;

export type SchoolDay = (typeof SCHOOL_WEEK)[number];

/** The dictionary keys for weekday names, indexed by `day_of_week`. */
export const DAY_KEYS = [
  "day.0",
  "day.1",
  "day.2",
  "day.3",
  "day.4",
  "day.5",
  "day.6",
] as const;

export type DayKey = (typeof DAY_KEYS)[number];

/** Dictionary key for a day index, e.g. dayKey(0) → "day.0". */
export function dayKey(day: number): DayKey {
  return DAY_KEYS[day] ?? "day.0";
}

/**
 * Date au format `YYYY-MM-DD` à partir des composantes LOCALES.
 *
 * `toISOString().slice(0, 10)` convertit d'abord en UTC : en Algérie
 * (UTC+1), minuit local devient 23 h la veille, et la clé de semaine
 * désigne le dimanche précédent. La clé doit refléter le jour tel que
 * l'école le vit, pas tel que le serveur le calcule.
 */
export function toDateKey(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/**
 * Dimanche de la semaine scolaire contenant `d`.
 *
 * La semaine scolaire algérienne va de dimanche à jeudi : son premier jour
 * est donc le dimanche, pas le lundi. La cantine ancrait ses menus sur le
 * lundi, si bien qu'un menu publié pour un dimanche atterrissait dans la
 * semaine précédente — et que le dimanche affiché n'était jamais le bon.
 *
 * Midi fixé volontairement : à minuit, un changement d'heure peut faire
 * basculer la date d'un jour.
 */
export function schoolWeekStart(d: Date): Date {
  const noon = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12);
  noon.setDate(noon.getDate() - noon.getDay());
  return noon;
}

/** Clé de semaine (`week_start`) pour une date quelconque. */
export function weekKeyOf(d: Date): string {
  return toDateKey(schoolWeekStart(d));
}
