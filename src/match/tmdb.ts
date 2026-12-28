import { eq } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "../db/client";
import { tmdbCache, type Lettering } from "../db/schema";
import { locales } from "../routing";
import { isReadable, posterColour } from "./artwork";

const searchSchema = z.object({
  results: z.array(
    z.object({
      id: z.number(),
      title: z.string(),
      original_title: z.string(),
      release_date: z.string().optional(),
    }),
  ),
});
const detailsSchema = z.object({
  id: z.number(),
  title: z.string(),
  original_title: z.string(),
  original_language: z.string(),
  release_date: z.string().optional(),
  runtime: z.number().nullish(),
  overview: z.string().nullish(),
  poster_path: z.string().nullish(),
  vote_average: z.number(),
  vote_count: z.number(),
  imdb_id: z.string().nullish(),
  genres: z.array(z.object({ id: z.number() })),
  /** Best rated first. */
  images: z.object({
    logos: z.array(z.object({ iso_639_1: z.string().nullable(), file_path: z.string(), aspect_ratio: z.number() })),
  }),
  production_countries: z.array(z.object({ iso_3166_1: z.string() })),
  credits: z.object({
    cast: z.array(z.object({ name: z.string(), character: z.string().nullish() })),
    crew: z.array(z.object({ job: z.string(), name: z.string() })),
  }),
  alternative_titles: z.object({ titles: z.array(z.object({ title: z.string() })) }),
  translations: z.object({
    translations: z.array(
      z.object({
        iso_639_1: z.string(),
        iso_3166_1: z.string(),
        data: z.object({ title: z.string().nullish(), overview: z.string().nullish() }),
      }),
    ),
  }),
});
export type TmdbDetails = z.infer<typeof detailsSchema>;
export type TmdbCandidate = z.infer<typeof searchSchema>["results"][number];

export interface FilmLook {
  colour: string | null;
  lettering: Record<string, Lettering>;
}

export interface FilmDirectory {
  search(title: string, year?: number): Promise<TmdbCandidate[]>;
  details(id: number): Promise<TmdbDetails>;
  look(id: number): Promise<FilmLook>;
}

/** TMDB client with a database cache, so a film is looked up once, not at every collection. */
export function tmdb(db: Db, key: string): FilmDirectory {
  const cached = async <T>(path: string, maxAgeDays: number, load: () => Promise<T>): Promise<T> => {
    const [hit] = await db.select().from(tmdbCache).where(eq(tmdbCache.path, path));
    if (hit && Date.now() - Date.parse(hit.fetchedAt) < maxAgeDays * 864e5) return JSON.parse(hit.body);
    const value = await load();
    const row = { path, body: JSON.stringify(value), fetchedAt: new Date().toISOString() };
    await db.insert(tmdbCache).values(row).onConflictDoUpdate({ target: tmdbCache.path, set: row });
    return value;
  };
  const get = async <T>(path: string, schema: z.ZodType<T>): Promise<T> => {
    // Accepts both the v3 key (query parameter) and the v4 read token (header).
    const isToken = key.length > 40;
    const url = new URL(`https://api.themoviedb.org/3${path}`);
    if (!isToken) url.searchParams.set("api_key", key);
    const res = await fetch(url, {
      headers: isToken ? { Authorization: `Bearer ${key}` } : {},
      signal: AbortSignal.timeout(15_000),
    });
    // The URL may contain the key: never put it in the message.
    if (!res.ok) throw new Error(`TMDB HTTP ${res.status} for ${path}`);
    return schema.parse(await res.json()); // Only what the schema names is kept and cached.
  };
  /** Null when TMDB no longer has it. */
  const image = async (path: string) => {
    const res = await fetch(`https://image.tmdb.org/t/p/w300${path}`, { signal: AbortSignal.timeout(15_000) });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`TMDB HTTP ${res.status} for ${path}`);
    return Buffer.from(await res.arrayBuffer());
  };
  const details = (id: number) => {
    const path = `/movie/${id}?append_to_response=credits,translations,alternative_titles,images`;
    return cached(path, 7, () => get(path, detailsSchema));
  };
  return {
    search: async (title, year) => {
      const path = `/search/movie?${new URLSearchParams({ query: title, language: "fr-FR", include_adult: "false", ...(year && { year: String(year) }) })}`;
      return (await cached(path, 3, () => get(path, searchSchema))).results;
    },
    details,
    look: (id) =>
      cached(`/look/${id}`, 7, async () => {
        const { images, original_language, poster_path } = await details(id);
        const lettering: FilmLook["lettering"] = {};
        for (const language of new Set([...locales, original_language])) {
          const own = images.logos.filter((l) => l.iso_639_1 === language);
          // Wide ones first, to be read in a timetable; TMDB draws its SVG files as PNG too.
          const ranked = [...own.filter((l) => l.aspect_ratio >= 1.6), ...own.filter((l) => l.aspect_ratio < 1.6)];
          for (const { file_path, aspect_ratio: ratio } of ranked.slice(0, 3)) {
            const path = file_path.replace(/\.svg$/, ".png");
            const drawing = await image(path);
            if (!drawing || !(await isReadable(drawing))) continue;
            lettering[language] = { path, ratio };
            break;
          }
        }
        const poster = poster_path && (await image(poster_path));
        return { colour: poster ? await posterColour(poster) : null, lettering };
      }),
  };
}
