import { addDays, programmeWeekStart, type Day } from "./time";

/**
 * Last day for which a cinema's regular programme is online. Weekly cinemas announce
 * a few events far ahead, so a later week only counts once most of its days are filled.
 */
export function publishedThrough(days: Day[], daysWithScreenings: Set<Day>, weekly: boolean): Day {
  const last = days.at(-1)!;
  if (!weekly) return last;
  let through = days[0];
  for (let start = programmeWeekStart(days[0]); start <= last; start = addDays(start, 7)) {
    const observed = days.filter((d) => d >= start && d < addDays(start, 7));
    const filled = observed.filter((d) => daysWithScreenings.has(d)).length;
    const current = start <= days[0];
    if (!current && (filled < 3 || filled / observed.length < 0.7)) break;
    through = observed.at(-1)!;
  }
  return through;
}

export type DayStatus = "screenings" | "none" | "not_published" | "failed" | "not_covered";

export interface RunSummary {
  status: "ok" | "failed";
  finishedAt: string;
  fromDay: Day;
  toDay: Day;
  publishedThrough: Day | null;
}

/** What an empty (or filled) row means for one cinema on one day. */
export function dayStatus(
  day: Day,
  count: number,
  covered: boolean,
  lastOk: RunSummary | undefined,
  last: RunSummary | undefined,
): DayStatus {
  if (count > 0) return "screenings";
  if (!covered || !last) return "not_covered";
  if (!lastOk || day > lastOk.toDay) return last.status === "failed" ? "failed" : "not_published";
  // A failed refresh leaves an older, still valid answer for days that run had covered.
  if (last.status === "failed") return "failed";
  return lastOk.publishedThrough && day > lastOk.publishedThrough ? "not_published" : "none";
}
