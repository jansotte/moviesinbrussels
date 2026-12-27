import { toUtc } from "./domain/time";
import type { Programme } from "./queries";
import type { Locale } from "./routing";

const POSTER = "https://image.tmdb.org/t/p/w342";

/** Only what the browser needs, with film texts already in the page's language. */
export function toView({ days, showings, cinemas }: Programme, locale: Locale) {
  const byName = cinemas.toSorted((a, b) => a.cinema.name.localeCompare(b.cinema.name, "fr"));
  const films = Object.fromEntries(
    showings.flatMap((s) => s.films).map((f) => {
      const title = { fr: f.titleFr, nl: f.titleNl, en: f.titleEn }[locale] ?? f.title;
      const own = { fr: f.synopsisFr, nl: f.synopsisNl, en: f.synopsisEn }[locale];
      return [
        f.id,
        {
          id: f.id,
          title,
          originalTitle: f.originalTitle && f.originalTitle !== title ? f.originalTitle : null,
          year: f.year,
          directors: f.directors,
          runtime: f.runtime,
          synopsis: own ?? f.synopsisEn ?? f.synopsisFr,
          poster: f.posterPath && POSTER + f.posterPath,
          release: f.release,
        },
      ];
    }),
  );
  return {
    /** When today started in Brussels, for the browser to tell the time there. */
    midnight: Date.parse(toUtc(days[0], 0, 0)),
    days,
    films,
    showings: showings.map((s) => ({
      id: s.id,
      cinemaId: s.cinemaId,
      day: s.day,
      start: s.start,
      end: s.end,
      filmIds: s.films.map((f) => f.id),
      room: s.room,
      audio: s.audio,
      subtitles: s.subtitles,
      label: s.label,
      tags: s.tags,
      passExceptions: s.passExceptions,
      bookingUrl: s.bookingUrl,
      pick: s.pick,
    })),
    cinemas: byName.map(({ cinema, ...state }) => ({ ...cinema, ...state })),
  };
}

export type View = ReturnType<typeof toView>;
export type FilmView = View["films"][string];
export type ShowingView = View["showings"][number];
export type CinemaView = View["cinemas"][number];
