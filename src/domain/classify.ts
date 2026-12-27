import { addDays, dayRange, programmeWeekStart, type Day } from "./time";

export type Release = "wide" | "rare";

export interface FilmScreening {
  filmId: string;
  cinemaId: string;
  day: Day;
  label: string | null;
  tags: string[];
}

/** Counts distinct cinemas per film over everything passed in; callers must not filter first. */
export function classifyFilms(screenings: FilmScreening[], threshold: number): Map<string, Release> {
  const cinemas = new Map<string, Set<string>>();
  for (const s of screenings) {
    if (!cinemas.has(s.filmId)) cinemas.set(s.filmId, new Set());
    cinemas.get(s.filmId)!.add(s.cinemaId);
  }
  return new Map([...cinemas].map(([film, set]) => [film, set.size >= threshold ? "wide" : "rare"]));
}

export interface PickContext {
  /** Every stored screening from the previous programme week onwards, all cinemas. */
  history: FilmScreening[];
  /** First day of the window the classification covers. */
  from: Day;
  release: Map<string, Release>;
  /** Was this cinema's programme successfully collected for that day? */
  observed: (cinemaId: string, day: Day) => boolean;
  isUgc: (cinemaId: string) => boolean;
  ugcCinemaIds: string[];
}

const RARE_LABEL = /kult|avant[- ]premi/i;
const MAX_ONE_OFF = 2;

/**
 * Does this screening belong in "Daily picks"? Rare films do, except that a film showing only
 * at UGC is usually a mainstream title. It qualifies if UGC itself labels the screening
 * (Kult, preview), or if it is a real one-off: at most two screenings in the whole
 * Wednesday-Tuesday week. A film with a single screening left on Monday may just be ending
 * its run, so the days already past and the previous week must have been observed too.
 */
export function isDailyPick(s: FilmScreening, ctx: PickContext): boolean {
  if (ctx.release.get(s.filmId) !== "rare") return false;
  const week = programmeWeekStart(s.day);
  const previousWeek = addDays(week, -7);
  const sameFilm = ctx.history.filter((h) => h.filmId === s.filmId && h.day >= previousWeek);
  if (!ctx.isUgc(s.cinemaId) || sameFilm.some((h) => h.day >= ctx.from && !ctx.isUgc(h.cinemaId))) return true;
  if ((s.label && RARE_LABEL.test(s.label)) || s.tags.includes("preview")) return true;

  const fullyObserved = ctx.ugcCinemaIds.every((id) => dayRange(previousWeek, 14).every((d) => ctx.observed(id, d)));
  if (!fullyObserved) return false;
  const inWeek = (from: Day) => sameFilm.filter((h) => h.day >= from && h.day < addDays(from, 7)).length;
  return inWeek(week) <= MAX_ONE_OFF && inWeek(previousWeek) <= MAX_ONE_OFF;
}
