import { normaliseTitle } from "./match/normalise";
import type { Programme } from "./queries";
import type { Locale } from "./routing";

const IMAGE = "https://image.tmdb.org/t/p/";

/** Black or white, whichever reads best on the colour. */
function inkOn(colour: string): "dark" | "light" {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(colour.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? "dark" : "light";
}

/** Only what the browser needs, with film texts already in the page's language. */
export function toView({ days, showings, cinemas }: Programme, locale: Locale) {
  const byName = cinemas.toSorted((a, b) => a.cinema.name.localeCompare(b.cinema.name, "fr"));
  const films = Object.fromEntries(
    showings.flatMap((s) => s.films).map((f) => {
      const titles = { fr: f.titleFr, nl: f.titleNl, en: f.titleEn };
      const latin = /\p{Script=Latin}/u.test(f.title);
      const readable = latin ? f.title : (f.titleEn ?? f.title);
      const title = titles[locale] ?? readable;
      const own = { fr: f.synopsisFr, nl: f.synopsisNl, en: f.synopsisEn }[locale];
      const lettering = f.lettering?.[locale] || (latin && f.lettering?.[f.originalLanguage ?? "en"]) || f.lettering?.en || null;
      const colour = f.colour ?? "#3c4247";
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
          poster: f.posterPath && `${IMAGE}w500${f.posterPath}`,
          thumbnail: f.posterPath && `${IMAGE}w154${f.posterPath}`,
          colour,
          ink: inkOn(colour),
          lettering: lettering && { src: `${IMAGE}w300${lettering.path}`, ratio: lettering.ratio },
          genres: f.genres ?? [],
          more: f.more,
          /** Every title and the directors, to search in. */
          search: [f.title, ...Object.values(titles), ...f.directors].map((s) => s && normaliseTitle(s)).filter(Boolean).join(" "),
        },
      ];
    }),
  );
  return {
    days,
    films,
    showings: showings.map((s) => ({
      id: s.id,
      cinemaId: s.cinemaId,
      day: s.day,
      start: s.start,
      end: s.end,
      endKnown: s.endKnown,
      filmIds: s.films.map((f) => f.id),
      room: s.room,
      audio: s.audio,
      subtitles: s.subtitles,
      label: s.label,
      tags: s.tags,
      passExceptions: s.passExceptions,
      bookingUrl: s.bookingUrl,
      // On phones, the UGC app opens on this address, but not on a booking one.
      ugcFilmUrl: s.cinemaId.startsWith("ugc-") ? `https://www.ugc.be/film.html?id=${s.filmKeys[0]}` : undefined,
      release: s.release,
    })),
    cinemas: byName.map(({ cinema, ...state }) => ({ ...cinema, ...state })),
  };
}

export type View = ReturnType<typeof toView>;
export type FilmView = View["films"][string];
export type ShowingView = View["showings"][number];
export type CinemaView = View["cinemas"][number];
