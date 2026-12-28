import * as cheerio from "cheerio";
import { DateTime } from "luxon";
import { toUtc, type Day } from "../domain/time";
import { addDetails, people, text } from "./html";
import { MarkupError, type Connector, type SourceScreeningInput } from "./types";

const SITE = "https://www.cinemaritcs.be/";
const LANGUAGES: Record<string, string> = {
  english: "en", french: "fr", dutch: "nl", german: "de", spanish: "es", italian: "it", portuguese: "pt",
  japanese: "ja", korean: "ko", persian: "fa", farsi: "fa", arabic: "ar", vietnamese: "vi", ukrainian: "uk", russian: "ru",
};
const languages = (s: string) =>
  Object.entries(LANGUAGES).flatMap(([name, code]) => (s.toLowerCase().includes(name) ? [code] : []));

export function parseRitcs(html: string, days: Day[]): SourceScreeningInput[] {
  const $ = cheerio.load(html);
  const events = $(".wp_theatre_event");
  if (events.length === 0) throw new MarkupError("RITCS: no event found");
  const wanted = new Set(days);
  return events
    .map((_, el): SourceScreeningInput[] => {
      const $s = $(el);
      const field = (name: string) => text($s.find(`.wp_theatre_event_${name}`).text());
      const link = $s.find(".wp_theatre_event_title a");
      const start = DateTime.fromFormat(`${field("startdate")} ${field("starttime")}`, "LLLL d, yyyy h:mm a", { locale: "en" });
      const url = link.attr("href");
      if (!url || !start.isValid) throw new MarkupError("RITCS: event without a link or date");
      const day = start.toISODate();
      if (!wanted.has(day)) return [];
      // "The Conversation (1974) – Francis Ford Coppola"
      const full = text(link.text());
      const parts = /^(.+?) \((\d{4})\) [–-] (.+)$/.exec(full);
      return [
        {
          ref: `${url} ${day} ${start.toFormat("HH:mm")}`,
          films: [
            { key: url, title: parts?.[1] ?? full, year: parts && Number(parts[2]), directors: parts ? people(parts[3]) : [], url },
          ],
          startsAt: toUtc(day, start.hour, start.minute),
          bookingUrl: $s.find("a.wp_theatre_event_tickets_url").attr("href") ?? url,
        },
      ];
    })
    .get();
}

/** The film's page opens with "103 minutes | English language, French subtitles". */
export function parseRitcsFilm(html: string) {
  const line = text(cheerio.load(html)(".entry-content p").first().text());
  const [runtime, version] = /^(\d+) min\w* ?\| ?(.*?subtitles|[^|]*?language)/i.exec(line)?.slice(1) ?? [];
  if (!version) return {};
  const [, spoken, subtitles] = /^(.*?languages?\b)?(.*subtitles)?/i.exec(version) ?? [];
  return {
    runtime: Number(runtime),
    version: {
      audio: "original" as const,
      audioLanguages: languages(spoken ?? ""),
      subtitles: subtitles === undefined ? null : languages(subtitles),
      versionRaw: version,
    },
  };
}

export const ritcs: Connector = {
  cinemaId: "ritcs",
  origins: ["https://www.cinemaritcs.be"],
  collect: async (days, http) => addDetails(parseRitcs(await http.get(SITE), days), http, parseRitcsFilm),
};
