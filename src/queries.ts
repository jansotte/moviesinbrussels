import { gte } from "drizzle-orm";
import { cinemas, isUgc } from "./cinemas";
import { config } from "./config";
import { connectors } from "./connectors";
import type { Db } from "./db/client";
import { collectionRun, film, screening, sourceFilm } from "./db/schema";
import { classifyFilms, isDailyPick, type FilmScreening, type Release } from "./domain/classify";
import { dayStatus, type DayStatus } from "./domain/programme";
import { addDays, dayRange, minutesInto, programmeWeekStart, today, type Day } from "./domain/time";

export type Film = typeof film.$inferSelect & { release: Release };
export type Audio = "original" | "fr_dub" | "nl_dub" | "silent" | "unknown";

export interface Showing {
  id: string;
  cinemaId: string;
  day: Day;
  startsAt: string;
  /** Minutes since midnight in Brussels; the end is an estimate when the source gives none. */
  start: number;
  end: number;
  films: Film[];
  room: string | null;
  audio: Audio;
  audioLanguages: string[];
  subtitles: string[] | null;
  label: string | null;
  tags: string[];
  passExceptions: string[];
  bookingUrl: string | null;
  pick: boolean;
}

export interface CinemaDay {
  status: DayStatus;
  /** Some screenings are online, but not the regular programme yet. */
  partial: boolean;
}

const DEFAULT_RUNTIME = 100;
const covered = new Set(connectors.map((c) => c.cinemaId));

/** "VF" is a dub, unless the film itself was made in French. */
function resolveAudio(audio: string, languages: string[], film: Film): Audio {
  if (audio === "fr_audio") return film.originalLanguage === "fr" ? "original" : "fr_dub";
  if (audio === "nl_audio") return film.originalLanguage === "nl" ? "original" : "nl_dub";
  return audio as Audio;
}

/** Everything the interface needs for the whole window, classified before any filter applies. */
export async function loadProgramme(db: Db, now = new Date()) {
  const first = today(now);
  const days = dayRange(first, config.windowDays);
  const historyStart = addDays(programmeWeekStart(first), -7);
  const [rows, sources, films, runs] = await Promise.all([
    db.select().from(screening).where(gte(screening.day, historyStart)).orderBy(screening.startsAt, screening.id),
    db.select().from(sourceFilm),
    db.select().from(film),
    db.select().from(collectionRun).where(gte(collectionRun.toDay, historyStart)).orderBy(collectionRun.id),
  ]);
  const filmIdOf = new Map(sources.map((s) => [`${s.cinemaId}\n${s.key}`, s.filmId]));
  const filmIds = (r: (typeof rows)[number]) => [
    ...new Set(r.filmKeys.map((k) => filmIdOf.get(`${r.cinemaId}\n${k}`)).filter((id) => id != null)),
  ];
  const history: FilmScreening[] = rows.flatMap((r) => filmIds(r).map((filmId) => ({ ...r, filmId })));
  const release = classifyFilms(history.filter((h) => h.day >= first && h.day <= days.at(-1)!), config.wideReleaseThreshold);
  const filmById = new Map(films.map((f): [string, Film] => [f.id, { ...f, release: release.get(f.id) ?? "rare" }]));

  const observedDays = new Set(
    runs.flatMap((r) =>
      r.status === "ok" && r.publishedThrough
        ? dayRange(r.fromDay, config.windowDays).filter((d) => d <= r.publishedThrough!).map((d) => `${r.cinemaId} ${d}`)
        : [],
    ),
  );
  const pickContext = {
    history,
    release,
    observed: (cinemaId: string, day: Day) => observedDays.has(`${cinemaId} ${day}`),
    isUgc,
    ugcCinemaIds: cinemas.map((c) => c.id).filter(isUgc),
  };

  const showings = rows
    .filter((r) => r.day >= first && r.day <= days.at(-1)!)
    .flatMap((r): Showing[] => {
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
          audio: resolveAudio(r.audio, r.audioLanguages, shown[0]),
          pick: ids.some((filmId) => isDailyPick({ ...r, filmId }, pickContext)),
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
