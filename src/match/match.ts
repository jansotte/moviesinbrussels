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
}

/** One line of config/film-overrides.json. */
export interface Override {
  title: string;
  /** Limits the override to one cinema. */
  cinemaId?: string;
  /** TMDB film to use; null keeps the entry apart from every other film. */
  tmdbId: number | null;
  note?: string;
}

export interface MatchResult {
  films: Map<string, MatchedFilm>;
  /** "<cinema>\n<source key>" -> film id */
  assignments: Map<string, string>;
  warnings: string[];
}

export const assignmentKey = (f: { cinemaId: string; key: string }) => `${f.cinemaId}\n${f.key}`;

/** Two source entries describe the same film: a shared title, and nothing contradicting it. */
function sameFilm(a: FilmToMatch, b: FilmToMatch): boolean {
  const titles = new Set([a.title, ...a.altTitles].map(normaliseTitle));
  if (![b.title, ...b.altTitles].some((t) => titles.has(normaliseTitle(t)))) return false;
  if (a.directors.length && b.directors.length) return sharesDirector(a.directors, b.directors);
  if (a.year && b.year && Math.abs(a.year - b.year) > 1) return false;
  return true;
}

function cluster(films: FilmToMatch[]): FilmToMatch[][] {
  const groups: FilmToMatch[][] = [];
  // Entries naming a director first, so that a bare title joins a group instead of bridging two homonyms.
  const ordered = [...films].sort((a, b) => Number(b.directors.length > 0) - Number(a.directors.length > 0));
  for (const film of ordered) {
    const hits = groups.filter((g) => g.some((other) => sameFilm(film, other)));
    if (hits.length === 1 || (hits.length > 1 && film.directors.length)) {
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
  };
}

function localFilm(group: FilmToMatch[]): MatchedFilm {
  const best = group.find((f) => f.directors.length) ?? group[0];
  const letters = group.map((f) => cleanTitle(f.title));
  // Prefer a title that is not all capitals.
  const title = letters.find((t) => t !== t.toUpperCase()) ?? letters[0];
  return {
    id: `local:${normaliseTitle(best.title)}|${best.directors.map(normaliseTitle).sort().join(",")}`,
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
  };
}

/** Finds the group on TMDB. Returns null rather than a doubtful match. */
async function findOnTmdb(group: FilmToMatch[], directory: FilmDirectory): Promise<TmdbDetails | null> {
  const titles = [...new Set(group.flatMap((f) => [f.title, ...f.altTitles]).map(cleanTitle))];
  const directors = group.flatMap((f) => f.directors);
  const years = group.map((f) => f.year).filter((y) => y !== null);
  const seen = new Set<number>();
  const exact: TmdbDetails[] = [];
  for (const title of titles) {
    for (const candidate of (await directory.search(title)).slice(0, 6)) {
      if (seen.has(candidate.id)) continue;
      seen.add(candidate.id);
      const year = Number(candidate.release_date?.slice(0, 4)) || null;
      const closeYear = !years.length || !year || years.some((y) => Math.abs(y - year) <= 2);
      const similarity = Math.max(
        ...titles.flatMap((t) => [titleSimilarity(t, candidate.title), titleSimilarity(t, candidate.original_title)]),
      );
      if (!closeYear && similarity < 1) continue;
      const details = await directory.details(candidate.id);
      const known = details.credits.crew.filter((c) => c.job === "Director").map((c) => c.name);
      if (directors.length) {
        if (sharesDirector(directors, known) && (similarity >= 0.5 || closeYear)) return details;
      } else if (similarity === 1 && closeYear) {
        exact.push(details);
      }
    }
  }
  return exact.length === 1 ? exact[0] : null;
}

export async function matchFilms(
  films: FilmToMatch[],
  overrides: Override[],
  directory: FilmDirectory | null,
): Promise<MatchResult> {
  const result: MatchResult = { films: new Map(), assignments: new Map(), warnings: [] };
  const assign = (film: MatchedFilm, group: FilmToMatch[]) => {
    if (!result.films.has(film.id)) result.films.set(film.id, film);
    for (const f of group) result.assignments.set(assignmentKey(f), film.id);
  };

  const automatic: FilmToMatch[] = [];
  for (const film of films) {
    const override = overrides.find(
      (o) => normaliseTitle(o.title) === normaliseTitle(film.title) && (!o.cinemaId || o.cinemaId === film.cinemaId),
    );
    if (override?.tmdbId === null) {
      const alone = localFilm([film]);
      assign({ ...alone, id: `${alone.id}|${film.cinemaId}` }, [film]);
    } else if (override && directory) {
      assign(fromTmdb(await directory.details(override.tmdbId!)), [film]);
    } else {
      automatic.push(film);
    }
  }
  for (const group of cluster(automatic)) {
    let details: TmdbDetails | null = null;
    try {
      details = directory && (await findOnTmdb(group, directory));
    } catch (error) {
      // TMDB being down must not hide a screening.
      result.warnings.push(`${group[0].title}: ${error instanceof Error ? error.message : error}`);
    }
    assign(details ? fromTmdb(details) : localFilm(group), group);
  }
  return result;
}
