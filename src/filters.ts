import type { PassId } from "./cinemas";
import type { CinemaView, FilmView, ShowingView, View } from "./view";

/** TMDB's film genres, but "TV Movie". */
export const GENRES = [28, 12, 16, 35, 80, 99, 18, 10751, 14, 36, 27, 10402, 9648, 10749, 878, 53, 10752, 37] as const;
export const NO_GENRE = 0;

export const PASSES: PassId[] = ["cineville", "ugc_unlimited"];
export const AUDIO = ["original", "fr", "nl"] as const;
export const SUBTITLES = ["fr", "nl", "en"] as const;

export interface Filters {
  /** TMDB numbers, or NO_GENRE; empty means all. */
  genres: number[];
  /** Empty means all. */
  cinemas: string[];
  /** Shown first, in this order. */
  favourites: string[];
  /** The passes that filled the list of cinemas, which can be changed afterwards. */
  startedFrom: PassId[];
  audio: string[];
  subtitles: string[];
  /** The screenings listed by film. */
  byFilm: boolean;
}

export const noFilters: Filters = { genres: [], cinemas: [], favourites: [], startedFrom: [], audio: [], subtitles: [], byFilm: false };

export const accepts = (c: CinemaView, pass: PassId) => c.passes[pass].status === "accepted";

export const flip = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);

/** Every cinema accepting any of these passes, to start from. */
export const startFrom = (passes: PassId[], cinemas: CinemaView[]): Partial<Filters> => ({
  startedFrom: passes,
  cinemas: cinemas.filter((c) => passes.some((p) => accepts(c, p))).map((c) => c.id),
});

/** The first cinema chosen removes the others; without the last one, all are back. */
export function flipCinema({ cinemas, startedFrom }: Filters, id: string): Partial<Filters> {
  const chosen = flip(cinemas, id);
  return { cinemas: chosen, startedFrom: chosen.length ? startedFrom : [] };
}

/** Whether the cinemas chosen are exactly the favourites. */
export const onlyFavourites = ({ cinemas, favourites }: Filters) =>
  favourites.length > 0 && favourites.length === cinemas.length && favourites.every((id) => cinemas.includes(id));

/** A click on the map: chosen, then also favourite, then neither. */
export function nextOnMap(f: Filters, id: string): Partial<Filters> {
  if (!f.cinemas.includes(id)) return flipCinema(f, id);
  const favourites = flip(f.favourites, id);
  return f.favourites.includes(id) ? { ...flipCinema(f, id), favourites } : { favourites };
}

/** Favourites first, the others in their usual order. */
export function inOrder<T extends { id: string }>(cinemas: T[], favourites: string[]): T[] {
  const rank = ({ id }: T) => (favourites.includes(id) ? favourites.indexOf(id) : favourites.length);
  return cinemas.toSorted((a, b) => rank(a) - rank(b));
}

export const showsCinema = (c: CinemaView, f: Filters) => f.cinemas.length === 0 || f.cinemas.includes(c.id);

const genresOf = ({ genres }: FilmView): number[] => {
  const known = genres.filter((g) => GENRES.includes(g as 28));
  return known.length ? known : [NO_GENRE];
};

export function showsScreening(s: ShowingView, cinema: CinemaView, films: View["films"], f: Filters): boolean {
  if (!showsCinema(cinema, f)) return false;
  // A screening refusing the pass; a cinema without it was added by hand.
  const passes = f.startedFrom.filter((p) => accepts(cinema, p));
  if (passes.length && passes.every((p) => s.passExceptions.includes(p))) return false;
  if (f.genres.length && !s.filmIds.some((id) => genresOf(films[id]).some((g) => f.genres.includes(g)))) return false;
  // A film without dialogue suits every language.
  if (s.audio === "silent") return true;
  if (f.audio.length && !f.audio.includes(s.audio)) return false;
  return f.subtitles.length === 0 || f.subtitles.some((l) => s.subtitles?.includes(l));
}

/** At least two years old. A more recent film may only look rare because its run is ending. */
const isOlder = (film: FilmView, day: string) => film.year !== null && film.year <= Number(day.slice(0, 4)) - 2;

/** The only screening of an older film in the whole week. */
export const isOnlyOne = (s: ShowingView, { showings, films }: Pick<View, "showings" | "films">) =>
  isOlder(films[s.filmIds[0]], s.day) && showings.filter((x) => x.filmIds.includes(s.filmIds[0])).length === 1;

/**
 * The posters at the top: up to six rare films, one screening each, in time order. Special
 * screenings and older films come first. Screenings are given by day, and a later day only fills the gaps.
 */
export function highlights(days: ShowingView[][], films: View["films"], count = 6): ShowingView[] {
  const chosen: ShowingView[] = [];
  for (const showings of days) {
    const rare = showings.filter((s) => {
      const film = films[s.filmIds[0]];
      return s.release === "rare" && s.filmIds.length === 1 && film.poster && (film.runtime ?? 0) >= 30;
    });
    const first = (s: ShowingView) => s.tags.length > 0 || isOlder(films[s.filmIds[0]], s.day);
    const picks: ShowingView[] = [];
    for (const s of [...rare.filter(first), ...rare.filter((x) => !first(x))]) {
      const seen = [...chosen, ...picks].some((p) => p.filmIds[0] === s.filmIds[0]);
      if (!seen && chosen.length + picks.length < count) picks.push(s);
    }
    chosen.push(...picks.sort((a, b) => a.start - b.start));
  }
  return chosen;
}

/** The films on the back of the printed programme, among the coming screenings: rare, the week's only screenings first, on as many different days as possible. */
export function printed(coming: ShowingView[], { showings, films }: Pick<View, "showings" | "films">, count = 4): ShowingView[] {
  const chosen: ShowingView[] = [];
  const cost = (s: ShowingView) => (isOnlyOne(s, { showings, films }) ? 0 : count) + chosen.filter((c) => c.day === s.day).length;
  let left = coming.filter((s) => {
    const film = films[s.filmIds[0]];
    return s.release === "rare" && s.filmIds.length === 1 && film.poster && film.synopsis && (film.runtime ?? 0) >= 30;
  });
  while (left.length > 0 && chosen.length < count) {
    const best = left.reduce((a, b) => (cost(b) < cost(a) ? b : a));
    chosen.push(best);
    left = left.filter((s) => s.filmIds[0] !== best.filmIds[0]);
  }
  return chosen.sort((a, b) => a.day.localeCompare(b.day) || a.start - b.start);
}

/** Whether it is too late to go: the first 15 minutes are commercials. */
export const missed = (s: { start: number }, now: number) => now >= s.start + 15;

/** Lists of the items sharing a key, in the order they come. */
export function grouped<T>(items: T[], key: (item: T) => string): T[][] {
  const groups = new Map<string, T[]>();
  for (const item of items) groups.set(key(item), [...(groups.get(key(item)) ?? []), item]);
  return [...groups.values()];
}

/** A screening that refuses a pass stands apart from the cinema's others, with its own logos. */
export const byCinema = (showings: ShowingView[]) => grouped(showings, (s) => [s.cinemaId, ...s.passExceptions].join());

/** The films with a screening still to come, by title. Films shown together count as one. */
export const byFilm = (showings: ShowingView[], films: View["films"], now: number | null) =>
  grouped(showings, (s) => s.filmIds.join())
    .filter((own) => own.some((s) => now === null || !missed(s, now)))
    .map((own) => ({ title: titleOf(own[0], films), film: films[own[0].filmIds[0]], showings: own }))
    .sort((a, b) => a.title.localeCompare(b.title));

export const titleOf = (s: ShowingView, films: View["films"]) => s.filmIds.map((id) => films[id].title).join(" + ");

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

/** One colour per day of the week, from Sunday. */
const DAY_COLOURS = ["#c6e04b", "#7fd6c2", "#ff6b4a", "#ffc928", "#8fc7ff", "#ff9fcb", "#b9a5ff"];
export const dayColour = (day: string, after = 0) => DAY_COLOURS[(new Date(day).getUTCDay() + after) % 7];
