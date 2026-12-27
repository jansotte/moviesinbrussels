import * as cheerio from "cheerio";
import { toUtc, type Day } from "../domain/time";
import { addDetails, minutes, people, text, textLines, valueAfter } from "./html";
import { MarkupError, type Connector, type SourceScreeningInput } from "./types";
import { parseVersion } from "./version";

const API = "https://www.cinema-palace.be/wp-json/palace/v1/getListingFilms";

export function parsePalaceDay(html: string, day: Day): SourceScreeningInput[] {
  const $ = cheerio.load(html);
  if ($(".results_films__wrapper").length === 0) throw new MarkupError("Palace: listing wrapper not found");
  return $("article.teaser_seances__block")
    .map((_, block): SourceScreeningInput => {
      const $b = $(block);
      const time = /^(\d{1,2})h(\d{2})$/.exec(text($b.find(".time").text()));
      const link = $b.find("h2 a");
      const url = link.attr("href");
      if (!time || !url) throw new MarkupError("Palace: screening without time or film link");
      const room = text($b.find(".room").text()) || null;
      const raw = text($b.find(".language").text());
      const bookingUrl = $b.find(".ticket a").attr("href") ?? null;
      const slug = new URL(url).pathname.split("/").filter(Boolean).at(-1)!;
      return {
        ref: bookingUrl?.split("/").at(-1) ?? `${day}-${time[0]}-${room}-${slug}`,
        films: [{ key: slug, title: text(link.text()), url }],
        startsAt: toUtc(day, Number(time[1]), Number(time[2])),
        room,
        ...parseVersion(raw),
        versionRaw: raw || null,
        bookingUrl,
      };
    })
    .get();
}

/** Director, year and running time are only on the film's own page. */
export function parsePalaceFilm(html: string) {
  const lines = textLines(html);
  return {
    directors: people(valueAfter(lines, "réalisation", "director")),
    year: Number(valueAfter(lines, "production")) || null,
    runtime: minutes(valueAfter(lines, "durée", "running time")),
  };
}

export const palace: Connector = {
  cinemaId: "palace",
  origins: ["https://www.cinema-palace.be"],
  async collect(days, http) {
    const all: SourceScreeningInput[] = [];
    for (const day of days) {
      const seance = day.replaceAll("-", "");
      const html = await http.get(`${API}?view=seances&display=ongoing&lang=fr&seance=${seance}`);
      all.push(...parsePalaceDay(html, day));
    }
    return addDetails(all, http, parsePalaceFilm);
  },
};
