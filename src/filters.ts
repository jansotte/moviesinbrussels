import type { PassId } from "./cinemas";
import type { CinemaView, ShowingView } from "./view";

export const PASSES: PassId[] = ["cineville", "ugc_unlimited"];
export const AUDIO = ["original", "fr", "nl"] as const;
export const SUBTITLES = ["fr", "nl", "en"] as const;

export interface Filters {
  release: "all" | "wide" | "rare";
  /** Excluded rather than included, so that a cinema added later shows up. */
  hidden: string[];
  /** Shown first, in this order. */
  favourites: string[];
  /** Cinemas accepting any of these passes; empty means no condition. */
  passes: PassId[];
  audio: string[];
  subtitles: string[];
}

export const noFilters: Filters = { release: "all", hidden: [], favourites: [], passes: [], audio: [], subtitles: [] };

export const accepts = (c: CinemaView, pass: PassId) => c.passes[pass].status === "accepted";

/** Favourites first, the others in their usual order. */
export function inOrder<T extends { id: string }>(cinemas: T[], favourites: string[]): T[] {
  const rank = ({ id }: T) => (favourites.includes(id) ? favourites.indexOf(id) : favourites.length);
  return cinemas.toSorted((a, b) => rank(a) - rank(b));
}

export const showsCinema = (c: CinemaView, f: Filters) =>
  !f.hidden.includes(c.id) && (f.passes.length === 0 || f.passes.some((p) => accepts(c, p)));

export function showsScreening(s: ShowingView, cinema: CinemaView, f: Filters): boolean {
  if (!showsCinema(cinema, f)) return false;
  if (f.passes.length && !f.passes.some((p) => accepts(cinema, p) && !s.passExceptions.includes(p))) return false;
  if (f.release !== "all" && s.release !== f.release) return false;
  // A film without dialogue suits every language.
  if (s.audio === "silent") return true;
  if (f.audio.length && !f.audio.includes(s.audio)) return false;
  return f.subtitles.length === 0 || f.subtitles.some((l) => s.subtitles?.includes(l));
}

/** Stacks overlapping blocks: returns the lane of each one, in the order given. */
export function lanes(blocks: { start: number; end: number }[]): number[] {
  const ends: number[] = [];
  return blocks.map(({ start, end }) => {
    const free = ends.findIndex((e) => e <= start);
    const lane = free < 0 ? ends.length : free;
    ends[lane] = end;
    return lane;
  });
}

export const clock = (minutes: number) =>
  `${String(Math.floor(minutes / 60) % 24).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

/** Day and minutes since midnight on a Brussels clock. */
export function brusselsClock(time: number): { today: string; minutes: number } {
  const [today, hhmm] = new Date(time).toLocaleString("sv-SE", { timeZone: "Europe/Brussels" }).split(" ");
  const [h, m] = hhmm.split(":").map(Number);
  return { today, minutes: h * 60 + m };
}
