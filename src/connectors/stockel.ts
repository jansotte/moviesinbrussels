import * as cheerio from "cheerio";
import { toUtc, type Day } from "../domain/time";
import { addDetails, dayFrom, minutes, people, text, textLines, valueAfter } from "./html";
import { MarkupError, type Connector, type SourceScreeningInput } from "./types";
import { parseVersion } from "./version";

const PAGE = "https://lightsinthecity.be/stockel/";

/** One hand-edited weekly table: a row per film and version, a column per day. */
export function parseStockel(html: string, days: Day[]): SourceScreeningInput[] {
  const $ = cheerio.load(html);
  const table = $("table.tablepress").first();
  const columns = table
    .find("thead tr")
    .first()
    .children()
    .map((_, cell) => ({ date: /(\d{1,2})\/(\d{1,2})/.exec($(cell).text()) }))
    .get();
  if (!columns.some((c) => c.date)) throw new MarkupError("Le Stockel: timetable not found");
  return table
    .find("tbody tr")
    .map((_, row) => {
      const cells = $(row).children();
      const link = cells.eq(0).find("a");
      const url = link.attr("href");
      const raw = text(cells.eq(1).text());
      return columns.flatMap(({ date }, i): SourceScreeningInput[] => {
        const day = date && dayFrom(days, Number(date[1]), Number(date[2]));
        const cell = cells.eq(i).text();
        const times = [...cell.matchAll(/(\d{1,2})[h:](\d{2})/g)];
        if (day && !times.length && /\d/.test(cell)) throw new MarkupError(`Le Stockel: unreadable time "${text(cell)}"`);
        if (!day || times.length === 0) return [];
        if (!url) throw new MarkupError("Le Stockel: film without a page");
        return times.map(([time, hour, minute]) => ({
          ref: `${url} ${raw} ${day} ${time}`,
          films: [{ key: url, title: text(link.text()), url }],
          startsAt: toUtc(day, Number(hour), Number(minute)),
          ...parseVersion(raw),
          versionRaw: raw || null,
          bookingUrl: PAGE,
        }));
      });
    })
    .get();
}

export function parseStockelFilm(html: string) {
  const lines = textLines(html);
  return {
    directors: people(valueAfter(lines, "réalisateur", "réalisateurs", "réalisatrice")),
    year: Number(/\d{4}$/.exec(valueAfter(lines, "sortie"))?.[0]) || null,
    runtime: minutes(valueAfter(lines, "durée")),
  };
}

export const stockel: Connector = {
  cinemaId: "stockel",
  origins: ["https://lightsinthecity.be"],
  collect: async (days, http) => addDetails(parseStockel(await http.get(PAGE), days), http, parseStockelFilm),
};
