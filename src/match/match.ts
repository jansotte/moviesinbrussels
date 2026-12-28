import type { FilmInfo, Lettering } from "../db/schema";
import { cleanTitle, normaliseTitle, sharesDirector, titleSimilarity } from "./normalise";
import type { FilmDirectory, TmdbDetails } from "./tmdb";

export interface FilmToMatch {
  cinemaId: string;
  key: string;
  title: string;
  altTitles: string[];
  directors: string[];
  year: number | null;
  runtime: number | null;
}

export interface MatchedFilm {
  id: string;
  tmdbId: number | null;
  title: string;
  originalTitle: string | null;
  originalLanguage: string | null;
  titleFr: string | null;
  titleNl: string | null;
  titleEn: string | null;
  year: number | null;
  directors: string[];
  runtime: number | null;
  synopsisFr: string | null;
  synopsisNl: string | null;
  synopsisEn: string | null;
  posterPath: string | null;
  /** Undefined when the images could not be read: the previous look stays. */
  colour?: string | null;
  genres: number[] | null;
  lettering?: Record<string, Lettering> | null;
  more: FilmInfo | null;
}

/** One line of config/film-overrides.json. */
export interface Override {
  title: string;
  /** Limits the override to one cinema. */
  cinemaId?: string;
  /** TMDB film to use; null keeps the entry apart from every other film. */
  tmdbId: number | null;
  /** False when TMDB's title artwork is unusable. */
  lettering?: false;
  note?: string;
}

export interface MatchResult {
  films: Map<string, MatchedFilm>;
  /** "<cinema>\n<source key>" -> film id */
  assignments: Map<string, string>;
  warnings: string[];
  /** Films TMDB could not be asked about: a previous match is better. */
  incomplete: Set<string>;
}

export const assignmentKey = (f: { cinemaId: string; key: string }) => `${f.cinemaId}\n${f.key}`;

function shareTitle(a: FilmToMatch, b: FilmToMatch): boolean {
  const titles = new Set([a.title, ...a.altTitles].map(normaliseTitle));
  return [b.title, ...b.altTitles].some((t) => titles.has(normaliseTitle(t)));
}

function contradict(a: FilmToMatch, b: FilmToMatch): boolean {
  const known = a.directors.length > 0 && b.directors.length > 0;
  if (known && !sharesDirector(a.directors, b.directors)) return true;
  if (!a.year || !b.year || Math.abs(a.year - b.year) <= 1) return false;
  // Cinemas may date a classic by its re-release, so only two old years tell remakes apart.
  return !known || Math.max(a.year, b.year) < new Date().getFullYear() - 1;
}

function cluster(films: FilmToMatch[]): FilmToMatch[][] {
  const groups: FilmToMatch[][] = [];
  const compatible = (a: FilmToMatch[], b: FilmToMatch[]) => !a.some((x) => b.some((y) => contradict(x, y)));
  // The best described first, so that a bare title joins a group instead of bridging two homonyms.
  const detail = (f: FilmToMatch) => (f.directors.length ? 2 : 0) + (f.year ? 1 : 0);
  for (const film of films.toSorted((a, b) => detail(b) - detail(a))) {
    const hits = groups.filter((g) => g.some((other) => shareTitle(film, other)) && compatible([film], g));
    if (hits.length === 1 || (hits.length > 1 && hits.every((g) => compatible(hits.flat(), g)))) {
      hits[0].push(film);
      for (const extra of hits.slice(1)) {
        hits[0].push(...extra);
        groups.splice(groups.indexOf(extra), 1);
      }
    } else {
      groups.push([film]); // No match, or ambiguous between homonyms: stay separate.
    }
  }
  return groups;
}

function fromTmdb(d: TmdbDetails): MatchedFilm {
  const translation = (lang: string, regions: string[]) => {
    const all = d.translations.translations.filter((t) => t.iso_639_1 === lang);
    const ranked = [...regions.flatMap((r) => all.filter((t) => t.iso_3166_1 === r)), ...all];
    return {
      title: ranked.map((t) => t.data.title).find(Boolean) ?? null,
      overview: ranked.map((t) => t.data.overview).find(Boolean) ?? null,
    };
  };
  const fr = translation("fr", ["BE", "FR"]);
  const nl = translation("nl", ["BE", "NL"]);
  const en = translation("en", ["US", "GB"]);
  const own = (lang: string) => (d.original_language === lang ? d.original_title : null);
  return {
    id: `tmdb:${d.id}`,
    tmdbId: d.id,
    title: d.original_title,
    originalTitle: d.original_title,
    originalLanguage: d.original_language,
    titleFr: fr.title ?? own("fr"),
    titleNl: nl.title ?? own("nl"),
    titleEn: en.title ?? own("en") ?? d.title,
    year: Number(d.release_date?.slice(0, 4)) || null,
    directors: d.credits.crew.filter((c) => c.job === "Director").map((c) => c.name),
    runtime: d.runtime || null,
    synopsisFr: fr.overview,
    synopsisNl: nl.overview,
    synopsisEn: en.overview ?? d.overview ?? null,
    posterPath: d.poster_path ?? null,
    colour: null,
    genres: d.genres.map((g) => g.id),
    lettering: null,
    more: {
      cast: d.credits.cast.slice(0, 8).map((c) => ({ name: c.name, character: c.character ?? "" })),
      rating: d.vote_count ? d.vote_average : null,
      votes: d.vote_count,
      countries: d.production_countries.map((c) => c.iso_3166_1),
      links: [
        ...(d.imdb_id ? [{ name: "IMDb", url: `https://www.imdb.com/title/${d.imdb_id}/` }] : []),
        { name: "Letterboxd", url: `https://letterboxd.com/tmdb/${d.id}` },
        { name: "TMDB", url: `https://www.themoviedb.org/movie/${d.id}` },
      ],
    },
  };
}

export function localFilm(group: FilmToMatch[]): MatchedFilm {
  const best = group.find((f) => f.directors.length) ?? group[0];
  const letters = group.map((f) => cleanTitle(f.title));
  // Prefer a title that is not all capitals.
  const title = letters.find((t) => t !== t.toUpperCase()) ?? letters[0];
  return {
    id: `local:${normaliseTitle(best.title)}|${best.directors.map(normaliseTitle).sort().join(",") || (best.year ?? "")}`,
    tmdbId: null,
    title,
    originalTitle: null,
    originalLanguage: null,
    titleFr: null,
    titleNl: null,
    titleEn: null,
    year: group.map((f) => f.year).find(Boolean) ?? null,
    directors: best.directors,
    runtime: group.map((f) => f.runtime).find(Boolean) ?? null,
    synopsisFr: null,
    synopsisNl: null,
    synopsisEn: null,
    posterPath: null,
    colour: null,
    genres: null,
    lettering: null,
    more: null,
  };
}

/** Finds the group on TMDB. Returns null rather than a doubtful match. */
async function findOnTmdb(group: FilmToMatch[], directory: FilmDirectory): Promise<TmdbDetails | null> {
  const titles = [...new Set(group.flatMap((f) => [f.title, ...f.altTitles]).map(cleanTitle))];
  const directors = group.flatMap((f) => f.directors);
  const years = group.map((f) => f.year).filter((y) => y !== null);
  const found = new Map<number, { details: TmdbDetails; similarity: number; yearsApart: number }>();
  // By year only when the title alone finds nothing: a common title hides new films, and cinemas get years wrong.
  const searches = [undefined, ...new Set(years)].flatMap((year) => titles.map((title) => ({ title, year })));
  for (const { title, year: searchYear } of searches) {
    if (searchYear && found.size) break;
    for (const { id, release_date } of (await directory.search(title, searchYear)).slice(0, 6)) {
      if (found.has(id)) continue;
      const details = await directory.details(id);
      const known = [
        details.title,
        details.original_title,
        ...details.alternative_titles.titles.map((t) => t.title),
        ...details.translations.translations.flatMap((t) => t.data.title || []),
      ];
      const similarity = Math.max(...titles.flatMap((t) => known.map((k) => titleSimilarity(t, k))));
      const year = Number(release_date?.slice(0, 4)) || null;
      const crew = details.credits.crew.filter((c) => c.job === "Director").map((c) => c.name);
      const yearsApart = year && years.length ? Math.min(...years.map((y) => Math.abs(y - year))) : 0;
      const plausible = directors.length
        ? sharesDirector(directors, crew) && similarity >= 0.6
        : similarity === 1 && yearsApart <= 2;
      if (plausible) found.set(id, { details, similarity, yearsApart });
    }
  }
  const [best, next] = [...found.values()].sort((x, y) => y.similarity - x.similarity || x.yearsApart - y.yearsApart);
  // Equally good candidates: doubtful.
  return best && (best.similarity !== next?.similarity || best.yearsApart !== next.yearsApart) ? best.details : null;
}

export async function matchFilms(
  films: FilmToMatch[],
  overrides: Override[],
  directory: FilmDirectory | null,
): Promise<MatchResult> {
  const result: MatchResult = { films: new Map(), assignments: new Map(), warnings: [], incomplete: new Set() };
  const assign = (film: MatchedFilm, group: FilmToMatch[]) => {
    // Two groups kept apart must not meet again under one local identifier.
    const id = film.tmdbId || !result.films.has(film.id) ? film.id : `${film.id}|${group[0].cinemaId}:${group[0].key}`;
    if (!result.films.has(id)) result.films.set(id, { ...film, id });
    for (const f of group) result.assignments.set(assignmentKey(f), id);
    return id;
  };

  /** TMDB being down must not hide a screening: undefined then. */
  const lookUp = async <T>(title: string, find: () => Promise<T | null>) => {
    try {
      return await find();
    } catch (error) {
      result.warnings.push(`${title}: ${error instanceof Error ? error.message : error}`);
      return undefined;
    }
  };

  const automatic: FilmToMatch[] = [];
  for (const film of films) {
    const override = overrides.find(
      (o) => normaliseTitle(o.title) === normaliseTitle(film.title) && (!o.cinemaId || o.cinemaId === film.cinemaId),
    );
    if (override?.tmdbId === null) {
      const alone = localFilm([film]);
      assign({ ...alone, id: `${alone.id}|${film.cinemaId}` }, [film]);
      continue;
    }
    if (override) {
      const { tmdbId } = override;
      const details = directory ? await lookUp(film.title, () => directory.details(tmdbId!)) : undefined;
      const id = assign(details ? fromTmdb(details) : { ...localFilm([film]), id: `tmdb:${tmdbId}`, tmdbId }, [film]);
      if (!details) result.incomplete.add(id);
    } else automatic.push(film);
  }
  for (const group of cluster(automatic)) {
    const details = directory ? await lookUp(group[0].title, () => findOnTmdb(group, directory)) : undefined;
    const id = assign(details ? fromTmdb(details) : localFilm(group), group);
    if (details === undefined) result.incomplete.add(id);
  }
  for (const film of result.films.values()) {
    const { tmdbId } = film;
    if (!directory || !tmdbId) continue;
    const look = await lookUp(film.title, () => directory.look(tmdbId));
    film.colour = look?.colour;
    film.lettering = look?.lettering;
    if (overrides.some((o) => o.lettering === false && o.tmdbId === tmdbId)) film.lettering = null;
  }
  return result;
}
