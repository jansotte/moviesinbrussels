import { index, integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";

/** Ratings, cast and links, from TMDB. */
export interface FilmInfo {
  cast: { name: string; character: string }[];
  /** Out of 10; null when nobody has voted yet. */
  rating: number | null;
  votes: number;
  countries: string[];
  links: { name: string; url: string }[];
}

/** The title as drawn on the film's poster: an image on TMDB, and its width divided by its height. */
export interface Lettering {
  path: string;
  ratio: number;
}

/** Canonical films, one row per film whatever the number of cinemas. */
export const film = sqliteTable("film", {
  /** "tmdb:123" when matched, else "local:..." built from title and director. */
  id: text("id").primaryKey(),
  tmdbId: integer("tmdb_id"),
  title: text("title").notNull(),
  originalTitle: text("original_title"),
  originalLanguage: text("original_language"),
  titleFr: text("title_fr"),
  titleNl: text("title_nl"),
  titleEn: text("title_en"),
  year: integer("year"),
  directors: text("directors", { mode: "json" }).$type<string[]>().notNull(),
  runtime: integer("runtime"),
  synopsisFr: text("synopsis_fr"),
  synopsisNl: text("synopsis_nl"),
  synopsisEn: text("synopsis_en"),
  posterPath: text("poster_path"),
  /** The poster's main colour, "#rrggbb". */
  colour: text("colour"),
  /** TMDB genre numbers. */
  genres: text("genres", { mode: "json" }).$type<number[]>(),
  /** By language. */
  lettering: text("lettering", { mode: "json" }).$type<Record<string, Lettering>>(),
  more: text("more", { mode: "json" }).$type<FilmInfo>(),
});

/** A film as one cinema describes it, and the canonical film it was matched to. */
export const sourceFilm = sqliteTable(
  "source_film",
  {
    cinemaId: text("cinema_id").notNull(),
    key: text("key").notNull(),
    title: text("title").notNull(),
    altTitles: text("alt_titles", { mode: "json" }).$type<string[]>().notNull(),
    directors: text("directors", { mode: "json" }).$type<string[]>().notNull(),
    year: integer("year"),
    runtime: integer("runtime"),
    url: text("url"),
    filmId: text("film_id"),
  },
  (t) => [primaryKey({ columns: [t.cinemaId, t.key] }), index("source_film_film").on(t.filmId)],
);

export const screening = sqliteTable(
  "screening",
  {
    /** "<cinema>:<source reference>" */
    id: text("id").primaryKey(),
    cinemaId: text("cinema_id").notNull(),
    /** Several keys for programmes of shorts and double bills. */
    filmKeys: text("film_keys", { mode: "json" }).$type<string[]>().notNull(),
    /** UTC, ISO 8601. */
    startsAt: text("starts_at").notNull(),
    endsAt: text("ends_at"),
    /** Brussels calendar day of the start. */
    day: text("day").notNull(),
    room: text("room"),
    audio: text("audio").notNull(),
    audioLanguages: text("audio_languages", { mode: "json" }).$type<string[]>().notNull(),
    subtitles: text("subtitles", { mode: "json" }).$type<string[]>(),
    versionRaw: text("version_raw"),
    format: text("format"),
    label: text("label"),
    tags: text("tags", { mode: "json" }).$type<string[]>().notNull(),
    passExceptions: text("pass_exceptions", { mode: "json" }).$type<string[]>().notNull(),
    bookingUrl: text("booking_url"),
    collectedAt: text("collected_at").notNull(),
  },
  (t) => [index("screening_day").on(t.day), index("screening_cinema_day").on(t.cinemaId, t.day)],
);

export const collectionRun = sqliteTable(
  "collection_run",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    cinemaId: text("cinema_id").notNull(),
    startedAt: text("started_at").notNull(),
    finishedAt: text("finished_at").notNull(),
    status: text("status", { enum: ["ok", "failed"] }).notNull(),
    fromDay: text("from_day").notNull(),
    toDay: text("to_day").notNull(),
    /** Last day for which the cinema's regular programme was online. */
    publishedThrough: text("published_through"),
    screenings: integer("screenings").notNull(),
    error: text("error"),
  },
  (t) => [index("run_cinema").on(t.cinemaId, t.id)],
);

export const tmdbCache = sqliteTable("tmdb_cache", {
  path: text("path").primaryKey(),
  body: text("body").notNull(),
  fetchedAt: text("fetched_at").notNull(),
});
