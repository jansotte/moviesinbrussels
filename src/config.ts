import { existsSync } from "node:fs";

if (existsSync(".env")) process.loadEnvFile(".env");

export const TIMEZONE = "Europe/Brussels";

const databaseUrl = process.env.DATABASE_URL ?? "file:./data/movies.db";

export const config = {
  databaseUrl,
  /** A hosted database is filled by the scheduled job (.github/workflows), never by the website. */
  hosted: !databaseUrl.startsWith("file:"),
  databaseAuthToken: process.env.DATABASE_AUTH_TOKEN,
  cacheDir: process.env.CACHE_DIR ?? "./data/http-cache",
  tmdbToken: process.env.TMDB_API_KEY || undefined,
  /** Days shown and collected, today included. */
  windowDays: Number(process.env.WINDOW_DAYS ?? 7),
  /** A film shown in at least this many cinemas is a "wide release". */
  wideReleaseThreshold: Number(process.env.WIDE_RELEASE_THRESHOLD ?? 3),
  /** Minimum delay between two requests to the same host. */
  requestDelayMs: Number(process.env.REQUEST_DELAY_MS ?? 2000),
  /** On-demand refresh is refused if the last run is more recent than this. */
  refreshCooldownMinutes: Number(process.env.REFRESH_COOLDOWN_MINUTES ?? 30),
};
