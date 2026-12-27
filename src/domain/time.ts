import { DateTime } from "luxon";
import { TIMEZONE } from "../config";

/** Calendar day in Brussels, YYYY-MM-DD. */
export type Day = string;

export const today = (now = new Date()): Day =>
  DateTime.fromJSDate(now, { zone: TIMEZONE }).toISODate()!;

export const addDays = (day: Day, n: number): Day =>
  DateTime.fromISO(day, { zone: TIMEZONE }).plus({ days: n }).toISODate()!;

export const dayRange = (from: Day, count: number): Day[] =>
  Array.from({ length: count }, (_, i) => addDays(from, i));

/** Brussels wall-clock time to a UTC ISO string. */
export function toUtc(day: Day, hour: number, minute: number): string {
  const local = DateTime.fromISO(day, { zone: TIMEZONE }).set({ hour, minute });
  if (!local.isValid) throw new Error(`Invalid date/time: ${day} ${hour}:${minute}`);
  return local.toUTC().toISO({ suppressMilliseconds: true })!;
}

export const localDay = (utcIso: string): Day =>
  DateTime.fromISO(utcIso, { zone: TIMEZONE }).toISODate()!;

/** Minutes since local midnight of `day`; exceeds 1440 for screenings ending after midnight. */
export function minutesInto(day: Day, utcIso: string): number {
  const t = DateTime.fromISO(utcIso, { zone: TIMEZONE });
  const days = Math.round(t.startOf("day").diff(DateTime.fromISO(day, { zone: TIMEZONE }), "days").days);
  return days * 1440 + t.hour * 60 + t.minute;
}

/** Belgian programme weeks run from Wednesday to Tuesday. */
export function programmeWeekStart(day: Day): Day {
  const weekday = DateTime.fromISO(day, { zone: TIMEZONE }).weekday; // Monday = 1
  return addDays(day, -((weekday - 3 + 7) % 7));
}
