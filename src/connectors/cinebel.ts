import * as cheerio from "cheerio";
import { toUtc, type Day } from "../domain/time";
import { dayFrom, minutes, people, text } from "./html";
import { MarkupError, type Connector, type SourceScreeningInput } from "./types";
import { parseVersion } from "./version";

const SITE = "https://cinebel.dhnet.be";

export function parseCinebel(html: string, days: Day[], bookingUrl: string): SourceScreeningInput[] {
  const $ = cheerio.load(html);
  const films = $('.subSection[id^="movie"]');
  if (films.length === 0) throw new MarkupError("Cinebel: no film found");
  return films
    .map((_, el) => {
      const $film = $(el);
      const heading = $film.find("h4").first();
      const original = text(heading.find(".originalTitle").text()).replace(/^\((.*)\)$/, "$1");
      heading.find(".originalTitle").remove();
      const infos = text($film.find(".scheduleMovieInfos").text());
      const credits = /\bde (.+?)(?: avec |$)/.exec(text($film.find(".moviePersonList p").first().text()));
      const film = {
        key: $film.attr("id")!,
        title: text(heading.text()),
        altTitles: original ? [original] : [],
        directors: people((credits?.[1] ?? "").replace("…", "")),
        year: Number(/- (\d{4})\b/.exec(infos)?.[1]) || null,
        runtime: minutes(/\d+h\d*/.exec(infos)?.[0] ?? "") || null, // "0h" when unknown.
      };
      return $film
        .find(".schedulesItem tbody tr")
        .map((_, row) => {
          const date = /(\d{1,2})\/(\d{1,2})/.exec($(row).find(".date").text());
          if (!date) throw new MarkupError(`Cinebel: row without a date for ${film.title}`);
          const day = dayFrom(days, Number(date[1]), Number(date[2]));
          if (!day) return [];
          // "VO" and "S.t. fr/nl" stand in two neighbouring abbreviations.
          const raw = text($(row).find("td").first().text()).replace("S.t.", "st");
          return $(row)
            .find(".hours span")
            .map((_, cell): SourceScreeningInput[] => {
              const time = /(\d{1,2}):(\d{2})/.exec($(cell).text());
              if (!time) throw new MarkupError(`Cinebel: unreadable time for ${film.title}`);
              return [
                {
                  ref: `${film.key} ${raw} ${day} ${time[0]}`,
                  films: [film],
                  startsAt: toUtc(day, Number(time[1]), Number(time[2])),
                  ...parseVersion(raw),
                  versionRaw: raw || null,
                  bookingUrl,
                },
              ];
            })
            .get();
        })
        .get();
    })
    .get();
}

/**
 * Aventure's and Kinepolis's own sites refuse automated visits, so this reads Cinebel, an
 * aggregator whose terms allow personal use only. Replace it before any public release.
 */
export const cinebel = (cinemaId: string, page: string, bookingUrl: string): Connector => ({
  cinemaId,
  origins: [SITE],
  collect: async (days, http) => parseCinebel(await http.get(`${SITE}/cinema/${page}`), days, bookingUrl),
});
