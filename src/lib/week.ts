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

/**
 * L'heure telle que l'école la vit, quel que soit le fuseau du serveur.
 *
 * Les fonctions tournent à Paris (`cdg1`), en UTC+1 l'hiver mais UTC+2
 * l'été, alors que l'Algérie reste à UTC+1 toute l'année : d'avril à
 * octobre, l'heure du serveur aurait une heure d'avance et « En cours »
 * désignerait le cours suivant. On lit donc l'heure d'Alger explicitement.
 */
export function algiersNow(now: Date = new Date()): {
  /** 0 = dimanche … 6 = samedi, comme `day_of_week`. */
  dow: number;
  /** Minutes écoulées depuis minuit. */
  minutes: number;
  /** `YYYY-MM-DD`. */
  iso: string;
} {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Algiers",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    weekday: "short",
    hour12: false,
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const hour = Number(get("hour")) % 24;
  return {
    dow: Math.max(0, days.indexOf(get("weekday"))),
    minutes: hour * 60 + Number(get("minute")),
    iso: `${get("year")}-${get("month")}-${get("day")}`,
  };
}
