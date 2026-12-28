import { and, gte, lte } from "drizzle-orm";
import { cinemas } from "./cinemas";
import { config } from "./config";
import { connectors } from "./connectors";
import type { Db } from "./db/client";
import { collectionRun, film, screening, sourceFilm } from "./db/schema";
import { classify, type Release } from "./domain/classify";
import { dayStatus, type DayStatus } from "./domain/programme";
import { addDays, dayRange, minutesInto, today, type Day } from "./domain/time";

export type Film = typeof film.$inferSelect;
export type Audio = "original" | "fr" | "nl" | "silent" | "unknown";

export interface Showing {
  id: string;
  cinemaId: string;
  day: Day;
  startsAt: string;
  /** Minutes since midnight in Brussels; the end is an estimate when the source gives none. */
  start: number;
  end: number;
  endKnown: boolean;
  films: Film[];
  room: string | null;
  audio: Audio;
  audioLanguages: string[];
  subtitles: string[] | null;
  label: string | null;
  tags: string[];
  passExceptions: string[];
  bookingUrl: string | null;
  release: Release;
}

export interface CinemaDay {
  status: DayStatus;
  /** Some screenings are online, but not the regular programme yet. */
  partial: boolean;
}

const DEFAULT_RUNTIME = 100;
const covered = new Set(connectors.map((c) => c.cinemaId));

/**
 * Cinemas write "VF" on French films too, although that is their original version. "fr" and "nl"
 * therefore mean dubbed here, and a film whose original language we do not know stays "unknown".
 */
export function resolveAudio(audio: string, { originalLanguage }: Pick<Film, "originalLanguage">): Audio {
  if (audio !== "fr" && audio !== "nl") return audio as Audio;
  if (!originalLanguage) return "unknown";
  return audio === originalLanguage ? "original" : audio;
}

/** Everything the interface needs for the whole window, classified before any filter applies. */
export async function loadProgramme(db: Db, now = new Date()) {
  const first = today(now);
  const days = dayRange(first, config.windowDays);
  const [rows, sources, films, runs] = await Promise.all([
    db.select().from(screening).where(and(gte(screening.day, first), lte(screening.day, days.at(-1)!))).orderBy(screening.startsAt, screening.id),
    db.select().from(sourceFilm),
    db.select().from(film),
    db.select().from(collectionRun).where(gte(collectionRun.toDay, addDays(first, -14))).orderBy(collectionRun.id),
  ]);
  const filmIdOf = new Map(sources.map((s) => [`${s.cinemaId}\n${s.key}`, s.filmId]));
  const filmIds = (r: (typeof rows)[number]) => [
    ...new Set(r.filmKeys.map((k) => filmIdOf.get(`${r.cinemaId}\n${k}`)).filter((id) => id != null)),
  ];
  const releaseOf = classify(rows.flatMap((r) => filmIds(r).map((filmId) => ({ ...r, filmId }))), config.wideReleaseThreshold);
  const filmById = new Map(films.map((f) => [f.id, f]));

  const showings = rows.flatMap((r): Showing[] => {
    const ids = filmIds(r);
    const shown = ids.map((id) => filmById.get(id)).filter((f) => f != null);
    if (shown.length === 0) return [];
    const start = minutesInto(r.day, r.startsAt);
    const runtime = shown.reduce((n, f) => n + (f.runtime ?? 0), 0) || DEFAULT_RUNTIME;
    return [
      {
        ...r,
        films: shown,
        start,
        end: r.endsAt ? minutesInto(r.day, r.endsAt) : start + runtime,
        endKnown: r.endsAt !== null || shown.every((f) => f.runtime),
        audio: resolveAudio(r.audio, shown[0]),
        release: ids.some((filmId) => releaseOf({ ...r, filmId }) === "rare") ? "rare" : "wide",
      },
    ];
  });

  const cinemaStates = cinemas.map((cinema) => {
    const own = runs.filter((r) => r.cinemaId === cinema.id);
    const lastOk = own.findLast((r) => r.status === "ok");
    const last = own.at(-1);
    return {
      cinema,
      updatedAt: lastOk?.finishedAt ?? null,
      failing: last?.status === "failed",
      days: Object.fromEntries(
        days.map((day): [Day, CinemaDay] => {
          const count = showings.filter((s) => s.cinemaId === cinema.id && s.day === day).length;
          return [
            day,
            {
              status: dayStatus(day, count, covered.has(cinema.id), lastOk, last),
              partial: count > 0 && !!lastOk?.publishedThrough && day > lastOk.publishedThrough,
            },
          ];
        }),
      ),
    };
  });
  return { days, showings, cinemas: cinemaStates };
}

export type Programme = Awaited<ReturnType<typeof loadProgramme>>;
