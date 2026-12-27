import * as cheerio from "cheerio";
import { toUtc, type Day } from "../domain/time";
import { addDetails, dayFrom, minutes, people, text } from "./html";
import { MarkupError, type Connector, type SourceScreeningInput } from "./types";
import { parseVersion } from "./version";

const MONTHS = "janvier février mars avril mai juin juillet août septembre octobre novembre décembre".split(" ");

export function parseGaleries(html: string, days: Day[]): SourceScreeningInput[] {
  const $ = cheerio.load(html);
  const groups = $(".cg-agenda > .day");
  if (groups.length === 0) throw new MarkupError("Galeries: agenda not found");
  return groups
    .map((_, group) => {
      const label = text($(group).find(".sticky").text());
      const date = /(\d{1,2})(?:er)? (\S+)$/.exec(label);
      const month = date ? MONTHS.indexOf(date[2].toLowerCase()) + 1 : 0;
      if (!month && label !== "Maintenant" && label !== "Demain") throw new MarkupError(`Galeries: unknown day "${label}"`);
      const day = month ? dayFrom(days, Number(date![1]), month) : days[label === "Demain" ? 1 : 0];
      if (!day) return [];
      return $(group)
        .find(".event-single")
        .map((_, el): SourceScreeningInput => {
          const $s = $(el);
          const link = $s.find(".wrap-title a");
          const url = link.attr("href");
          const time = /^(\d{1,2}):(\d{2})$/.exec(text($s.find("time").text()));
          if (!url || !time) throw new MarkupError(`Galeries: incomplete screening on ${day}`);
          const bookingUrl = $s.find("a.time").attr("href") ?? null;
          // "Expat Cinema : Le Corset", "Avant-première : Werwulf"
          const [, label, title] = /^(?:(Expat Cinema|Avant-première) : )?(.+)$/i.exec(text(link.text())) ?? [];
          const raw = text($s.find(".version").text());
          return {
            ref: /showId=(\d+)/.exec(bookingUrl ?? "")?.[1] ?? `${day} ${time[0]} ${url}`,
            films: [
              { key: url, title, directors: people($s.find(".undertitle span").eq(1).text()), url },
            ],
            startsAt: toUtc(day, Number(time[1]), Number(time[2])),
            room: text($s.find(".room").text()) || null,
            ...parseVersion(raw),
            versionRaw: raw || null,
            label: label ?? null,
            bookingUrl,
          };
        })
        .get();
    })
    .get();
}

export function parseGaleriesFilm(html: string) {
  const $ = cheerio.load(html);
  return {
    year: Number($(".cg-movies-details .year-film em").first().text()) || null,
    runtime: minutes($(".cg-movies-details .duration em").first().text()),
  };
}

export const galeries: Connector = {
  cinemaId: "galeries",
  origins: ["https://galeries.be"],
  async collect(days, http) {
    const agenda = await http.get("https://galeries.be/fr/programmation/");
    return addDetails(parseGaleries(agenda, days), http, parseGaleriesFilm);
  },
};
