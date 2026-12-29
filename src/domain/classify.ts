import { isMultiplex } from "../cinemas";

export type Release = "wide" | "rare";

export interface FilmScreening {
  filmId: string;
  cinemaId: string;
  label: string | null;
}

/** UGC labels its special screenings (Kult, previews, opera); this label marks ordinary children's films. */
const ORDINARY_LABEL = /family/i;

/**
 * Rare: the film shows in fewer cinemas than the threshold. At UGC and Kinepolis alone it is
 * usually a mainstream title, so only the screenings UGC labels as special are rare.
 * Counts distinct cinemas over everything passed in; callers must not filter first.
 */
export function classify(screenings: FilmScreening[], threshold: number): (s: FilmScreening) => Release {
  const cinemas = new Map<string, Set<string>>();
  for (const s of screenings) {
    if (!cinemas.has(s.filmId)) cinemas.set(s.filmId, new Set());
    cinemas.get(s.filmId)!.add(s.cinemaId);
  }
  return ({ filmId, label }) => {
    const shownIn = [...cinemas.get(filmId)!];
    if (shownIn.length >= threshold) return "wide";
    const special = label !== null && !ORDINARY_LABEL.test(label);
    return shownIn.every(isMultiplex) && !special ? "wide" : "rare";
  };
}
