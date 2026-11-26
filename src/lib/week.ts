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
