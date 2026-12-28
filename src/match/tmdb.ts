import { eq } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "../db/client";
import { tmdbCache } from "../db/schema";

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

export interface FilmDirectory {
  search(title: string, year?: number): Promise<TmdbCandidate[]>;
  details(id: number): Promise<TmdbDetails>;
}

/** TMDB client with a database cache, so a film is looked up once, not at every collection. */
export function tmdb(db: Db, key: string): FilmDirectory {
  const get = async (path: string, maxAgeDays: number): Promise<unknown> => {
    const [hit] = await db.select().from(tmdbCache).where(eq(tmdbCache.path, path));
    if (hit && Date.now() - Date.parse(hit.fetchedAt) < maxAgeDays * 864e5) return JSON.parse(hit.body);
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
    const body = await res.text();
    const row = { path, body, fetchedAt: new Date().toISOString() };
    await db.insert(tmdbCache).values(row).onConflictDoUpdate({ target: tmdbCache.path, set: row });
    return JSON.parse(body);
  };
  return {
    search: async (title, year) =>
      searchSchema.parse(
        await get(`/search/movie?${new URLSearchParams({ query: title, language: "fr-FR", include_adult: "false", ...(year && { year: String(year) }) })}`, 3),
      ).results,
    details: async (id) =>
      detailsSchema.parse(await get(`/movie/${id}?append_to_response=credits,translations,alternative_titles`, 7)),
  };
}
