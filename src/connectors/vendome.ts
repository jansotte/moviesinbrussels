import * as cheerio from "cheerio";
import { toUtc, type Day } from "../domain/time";
import { addDetails, dayFrom, minutes, people, text, textLines, valueAfter } from "./html";
import { MarkupError, type Connector, type SourceScreeningInput } from "./types";
import { parseVersion } from "./version";

/** Plain HTTP: the site's certificate expired on 23 December 2026. */
const SITE = "http://www.cinema-vendome.be";

export function parseVendome(html: string, days: Day[]): SourceScreeningInput[] {
  const $ = cheerio.load(html);
  const titles = $("#zone_contenu h2");
  if (titles.length === 0) throw new MarkupError("Vendôme: no film found");
  return titles
    .map((_, h2) => {
      // "Billie, à la Croisée des Mondes (Hexed)"
      const [, title, original] = /^(.+?)(?: \((.+)\))?$/.exec(text($(h2).text())) ?? [];
      const $film = $(h2).nextUntil("h2");
      const path = $film.find('a[href^="/les_films/"]').attr("href");
      if (!path) throw new MarkupError(`Vendôme: no page for ${title}`);
      return $film
        .find(".taille_contexte")
        .map((_, row) => {
          const line = text($(row).text());
          const date = /(\d{1,2}) \/ (\d{1,2})/.exec(line);
          if (!date) throw new MarkupError(`Vendôme: row without a date for ${title}`);
          const day = dayFrom(days, Number(date[1]), Number(date[2]));
          if (!day) return [];
          const times = [...line.matchAll(/(\d{1,2}):(\d{2})/g)];
          if (!times.length) throw new MarkupError(`Vendôme: no time on ${day} for ${title}`);
          return times.map(
            ([time, hour, minute]): SourceScreeningInput => ({
              ref: `${path} ${day} ${time}`,
              films: [{ key: path, title, altTitles: original ? [original] : [], url: SITE + path }],
              startsAt: toUtc(day, Number(hour), Number(minute)),
              bookingUrl: "https://www.billetweb.fr/pro/cinemavendome",
            }),
          );
        })
        .get();
    })
    .get();
}

export function parseVendomeFilm(html: string) {
  const lines = textLines(html);
  const runtime = valueAfter(lines, "durée");
  const raw = runtime ? (lines[lines.indexOf(runtime) + 1] ?? "") : "";
  return {
    directors: people(valueAfter(lines, "réalisateur", "réalisateurs", "réalisatrice")),
    year: Number(/\d{4}$/.exec(valueAfter(lines, "date de sortie"))?.[0]) || null,
    runtime: minutes(runtime),
    version: { ...parseVersion(raw), versionRaw: raw || null },
  };
}

export const vendome: Connector = {
  cinemaId: "vendome",
  origins: [SITE],
  collect: async (days, http) =>
    addDetails(parseVendome(await http.get(`${SITE}/les_films/horaires`), days), http, parseVendomeFilm),
};
