import { setTimeout as sleep } from "node:timers/promises";
import { and, eq, gte, lt } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import overrides from "../config/film-overrides.json";
import { cinemaById } from "./cinemas";
import { config } from "./config";
import { connectors as allConnectors } from "./connectors";
import { screeningSchema, type Connector, type Http, type SourceScreening } from "./connectors/types";
import type { Db } from "./db/client";
import { collectionRun, film, screening, sourceFilm } from "./db/schema";
import { publishedThrough } from "./domain/programme";
import { addDays, dayRange, localDay, today, type Day } from "./domain/time";
import { PoliteHttp } from "./http";
import { assignmentKey, localFilm, matchFilms, type Override } from "./match/match";
import { tmdb, type FilmDirectory } from "./match/tmdb";

type Network = { for(origins: string[]): Http };

export interface CollectOptions {
  http?: Network;
  connectors?: Connector[];
  directory?: FilmDirectory | null;
  now?: Date;
  /** How long to wait before each new try at a cinema that failed, in ms. */
  retryAfter?: number[];
  log?: (message: string) => void;
}

/** Validation rejects the whole batch: half a programme would look like a full one. */
async function fetchCinema(connector: Connector, days: Day[], http: Network, [wait, ...later]: number[], log: (message: string) => void): Promise<SourceScreening[]> {
  try {
    return screeningSchema.array().parse(await connector.collect(days, http.for(connector.origins)));
  } catch (error) {
    if (wait === undefined) throw error;
    log(`${connector.cinemaId}: ${String(error).slice(0, 200)} - trying again in ${wait / 1000} s`);
    await sleep(wait);
    return fetchCinema(connector, days, http, later, log);
  }
}

/** Only what the source writes in its label or title; never deduced from the number of cinemas. */
export const statedTags = (stated: string) =>
  [
    /avant[- ]premi|voorpremi|\bpreview\b/i.test(stated) && "preview",
    /r[ée]trospecti/i.test(stated) && "retrospective",
    /festival/i.test(stated) && "festival",
    /viva l.op[ée]ra|[ée]v[ée]nement|cin[ée][- ](?:concert|d[ée]bat)|\bevent\b/i.test(stated) && "event",
  ].filter((tag) => tag !== false);

async function storeCinema(db: Db, cinemaId: string, fetched: PromiseSettledResult<SourceScreening[]>, days: Day[], now: Date) {
  const startedAt = now.toISOString();
  const run = { cinemaId, startedAt, fromDay: days[0], toDay: days.at(-1)! };
  try {
    if (fetched.status === "rejected") throw fetched.reason;
    const found = fetched.value;
    if (found.length === 0) {
      const upcoming = await db
        .select({ id: screening.id })
        .from(screening)
        .where(and(eq(screening.cinemaId, cinemaId), gte(screening.startsAt, startedAt)))
        .limit(1);
      if (upcoming.length) {
        throw new Error("Source returned no screening although upcoming ones were known: kept the previous data");
      }
    }
    const films = new Map(found.flatMap((s) => s.films).map((f) => [f.key, f]));
    // One batch: all or nothing, and a single exchange with a distant database.
    const statements: BatchItem<"sqlite">[] = [];
    // Past screenings stay: sites drop them during the day.
    const wipe = db.delete(screening).where(and(eq(screening.cinemaId, cinemaId), gte(screening.startsAt, startedAt)));
    for (const f of films.values()) {
      const row = { ...f, cinemaId };
      // Until it is matched, a new film stands on its own: its screenings are never hidden.
      const alone = localFilm([row]);
      statements.push(
        db.insert(film).values(alone).onConflictDoNothing(),
        db.insert(sourceFilm).values({ ...row, filmId: alone.id }).onConflictDoUpdate({ target: [sourceFilm.cinemaId, sourceFilm.key], set: row }),
      );
    }
    for (const { ref, films: shown, ...s } of found) {
      const row = {
        ...s,
        id: `${cinemaId}:${ref}`,
        cinemaId,
        filmKeys: shown.map((f) => f.key),
        tags: [...new Set([...s.tags, ...statedTags([s.label, ...shown.map((f) => f.title)].join(" ; "))])],
        day: localDay(s.startsAt),
        collectedAt: startedAt,
      };
      statements.push(db.insert(screening).values(row).onConflictDoUpdate({ target: screening.id, set: row }));
    }
    const filled = new Set(found.map((s) => localDay(s.startsAt)));
    const done = db.insert(collectionRun).values({
      ...run,
      finishedAt: new Date().toISOString(),
      status: "ok",
      screenings: found.length,
      publishedThrough: publishedThrough(days, filled, cinemaById.get(cinemaId)!.weekly),
    });
    await db.batch([wipe, ...statements, done]);
    return { cinemaId, ok: true, screenings: found.length };
  } catch (error) {
    const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    await db.insert(collectionRun).values({
      ...run,
      finishedAt: new Date().toISOString(),
      status: "failed",
      screenings: 0,
      error: message.slice(0, 1000),
    });
    return { cinemaId, ok: false, screenings: 0, error: message };
  }
}

/** Matches every known source film again, so new overrides and new cinemas apply to old entries. */
export async function rematch(db: Db, directory: FilmDirectory | null, now = new Date()) {
  const recent = await db
    .select({ cinemaId: screening.cinemaId, keys: screening.filmKeys })
    .from(screening)
    .where(gte(screening.day, addDays(today(now), -14)));
  const used = new Set(recent.flatMap((s) => s.keys.map((key) => assignmentKey({ cinemaId: s.cinemaId, key }))));
  const entries = (await db.select().from(sourceFilm)).filter((f) => used.has(assignmentKey(f)));
  const result = await matchFilms(entries, overrides as Override[], directory);
  const { films, assignments, incomplete } = result;
  const matched = (f: (typeof entries)[number]) => f.filmId?.startsWith("tmdb:");
  const newId = (f: (typeof entries)[number]) => assignments.get(assignmentKey(f))!;
  const previous = new Map(entries.filter(matched).map((f) => [newId(f), f.filmId]));
  const filmIdOf = (f: (typeof entries)[number]) => {
    if (!incomplete.has(newId(f))) return newId(f);
    return matched(f) ? f.filmId : (previous.get(newId(f)) ?? newId(f));
  };
  const [first, ...others]: BatchItem<"sqlite">[] = [
    ...[...films.values()].map((row) => {
      const insert = db.insert(film).values(row);
      const keep = row.tmdbId && incomplete.has(row.id);
      return keep ? insert.onConflictDoNothing() : insert.onConflictDoUpdate({ target: film.id, set: row });
    }),
    ...entries.map((f) =>
      db
        .update(sourceFilm)
        .set({ filmId: filmIdOf(f) })
        .where(and(eq(sourceFilm.cinemaId, f.cinemaId), eq(sourceFilm.key, f.key))),
    ),
  ];
  if (first) await db.batch([first, ...others]);
  return result;
}

export async function collect(db: Db, options: CollectOptions = {}) {
  const { http = new PoliteHttp(), connectors = allConnectors, now = new Date(), retryAfter = [], log = () => {} } = options;
  const directory = options.directory !== undefined ? options.directory : config.tmdbToken ? tmdb(db, config.tmdbToken) : null;
  const days = dayRange(today(now), config.windowDays);
  // Different hosts in parallel (the HTTP client queues requests per host), database writes one by one.
  const fetched = await Promise.allSettled(connectors.map((c) => fetchCinema(c, days, http, retryAfter, log)));
  const results = [];
  for (const [i, { cinemaId }] of connectors.entries()) {
    const r = await storeCinema(db, cinemaId, fetched[i], days, now);
    log(r.ok ? `${cinemaId}: ${r.screenings} screenings` : `${cinemaId}: FAILED - ${r.error}`);
    results.push(r);
  }
  const { films, warnings } = await rematch(db, directory, now);
  warnings.forEach((w) => log(`film matching: ${w}`));
  const matched = [...films.values()].filter((f) => f.tmdbId).length;
  log(`${films.size} films, ${matched} matched on TMDB${directory ? "" : " (no TMDB_API_KEY)"}`);
  await db.delete(collectionRun).where(lt(collectionRun.fromDay, addDays(today(now), -60)));
  return results;
}
