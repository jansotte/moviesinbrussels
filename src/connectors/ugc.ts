import * as cheerio from "cheerio";
import { addDays, toUtc, type Day } from "../domain/time";
import { MarkupError, type Connector, type SourceScreeningInput } from "./types";
import { parseVersion } from "./version";

const text = (s: string) => s.replace(/\s+/g, " ").trim();

function tagsOf(label: string): SourceScreeningInput["tags"] {
  if (/avant[- ]premi/i.test(label)) return ["preview"];
  if (/festival/i.test(label)) return ["festival"];
  if (/viva|[ée]v[ée]nement/i.test(label)) return ["event"];
  return [];
}

export function parseUgcDay(html: string, day: Day, ugcId: number): SourceScreeningInput[] {
  const $ = cheerio.load(html);
  const films = $(".component--cinema-list-item");
  const buttons = $("button[data-showing]");
  if (films.length === 0 && !$("body").text().trim()) return [];
  if (films.length === 0) throw new MarkupError("UGC: no film block found");

  const [y, m, d] = day.split("-");
  const screenings: SourceScreeningInput[] = [];
  films.each((_, film) => {
    const $film = $(film);
    const info = text($film.find(".info-wrapper").text());
    const runtime = /\((\d+)h(\d{2})?\)/.exec(info);
    const directors = /\bDe (.+?) (?:Avec|Synopsis)\b/.exec(info)?.[1] ?? "";
    const release = /Sortie le \d{1,2} \S+ (\d{4})/.exec(info)?.[1];
    $film.find("button[data-showing]").each((_, button) => {
      const $b = $(button);
      if ($b.attr("data-seancedate") !== `${d}/${m}/${y}` || Number($b.attr("data-cinemaid")) !== ugcId) return;
      const id = $b.attr("data-showing")!;
      const time = /^(\d{1,2}):(\d{2})$/.exec($b.attr("data-seancehour") ?? "");
      if (!time) throw new MarkupError(`UGC: no start time for screening ${id}`);
      const [hour, minute] = [Number(time[1]), Number(time[2])];
      const end = /fin (\d{1,2}):(\d{2})/.exec($b.find(".screening-time-end").text());
      const startsAt = toUtc(day, hour, minute);
      const endsNextDay = end && Number(end[1]) * 60 + Number(end[2]) < hour * 60 + minute;
      const endsAt = end ? toUtc(endsNextDay ? addDays(day, 1) : day, Number(end[1]), Number(end[2])) : null;
      const label = text($b.attr("data-labelnom") ?? "");
      const raw = $b.attr("data-version") ?? "";
      screenings.push({
        ref: id,
        films: [
          {
            key: $b.attr("data-filmid")!,
            title: text($b.attr("data-film")!),
            directors: directors.split(",").map(text).filter(Boolean),
            // Belgian release year, close to but not always the production year.
            year: release ? Number(release) : null,
            runtime: runtime ? Number(runtime[1]) * 60 + Number(runtime[2] ?? 0) : null,
            url: $film.find(".block--title a").attr("href")?.replace(/\?.*$/, "") ?? null,
          },
        ],
        startsAt,
        endsAt,
        room: text($b.find(".screening-room, .screening-bottom").first().text()) || null,
        ...parseVersion(raw),
        versionRaw: raw || null,
        label: label || null,
        tags: tagsOf(label),
        bookingUrl: `https://www.ugc.be/reservationSeances.html?id=${id}`,
      });
    });
  });
  const expected = buttons.filter((_, b) => $(b).attr("data-seancedate") === `${d}/${m}/${y}`);
  const ids = new Set(expected.map((_, b) => $(b).attr("data-showing")).get());
  if (new Set(screenings.map((s) => s.ref)).size !== ids.size) {
    throw new MarkupError("UGC: some screenings are outside the film blocks");
  }
  return [...new Map(screenings.map((s) => [s.ref, s])).values()];
}

export const ugc = (cinemaId: string, ugcId: number): Connector => ({
  cinemaId,
  async collect(days, http) {
    const all: SourceScreeningInput[] = [];
    for (const day of days) {
      const url = `https://www.ugc.be/showingsCinemaAjaxAction!getShowingsForCinemaPage.action?cinemaId=${ugcId}&date=${day}`;
      all.push(...parseUgcDay(await http.get(url), day, ugcId));
    }
    return all;
  },
});
