import * as cheerio from "cheerio";
import { addDays, toUtc, type Day } from "../domain/time";
import { MarkupError, type Connector, type SourceFilmInput, type SourceScreeningInput } from "./types";

const text = (s: string) => s.replace(/[\s\u00a0]+/g, " ").trim();
const codes = (s: string) => (s.match(/\b[A-Z]{2}\b/g) ?? []).map((c) => c.toLowerCase());

/** "NB ⁄ 87' ⁄ V: EN ⁄ ST: —" */
function parseDetails(raw: string) {
  const parts = text(raw).split("⁄").map(text).filter(Boolean);
  const value = (name: string) => parts.find((p) => p.startsWith(`${name}:`))?.slice(name.length + 1).trim();
  const [spoken, subtitles, intertitles] = [value("V"), value("ST"), value("TIT")];
  const silent = intertitles !== undefined || parts.some((p) => /sans dialogue|no dialogue/i.test(p));
  const runtime = parts.map((p) => /^(\d+)'$/.exec(p)?.[1]).find(Boolean);
  return {
    runtime: runtime ? Number(runtime) : null,
    audio: silent ? ("silent" as const) : ("original" as const),
    audioLanguages: codes(spoken ?? ""),
    subtitles: subtitles === undefined ? null : codes(subtitles),
    format: parts.find((p) => /^(35|16|70)\s*mm|^DCP/i.test(p)) ?? null,
  };
}

export function parseCinematek(html: string, days: Day[]): SourceScreeningInput[] {
  const $ = cheerio.load(html);
  const groups = $(".screening-date-group");
  if (groups.length === 0) throw new MarkupError("CINEMATEK: no date group found");
  const wanted = new Set(days);
  const screenings: SourceScreeningInput[] = [];
  groups.each((_, group) => {
    const day = $(group).find("[data-date]").attr("data-date");
    if (!day) throw new MarkupError("CINEMATEK: date group without a date");
    if (!wanted.has(day)) return;
    $(group)
      .find("a.screening")
      .each((_, el) => {
        const $s = $(el);
        const ref = $s.attr("data-id");
        const url = $s.attr("href");
        const time = /^(\d{1,2}):(\d{2})$/.exec($s.find(".screening__time").text().replace(/\s/g, ""));
        if (!ref || !url || !time) throw new MarkupError(`CINEMATEK: incomplete screening on ${day}`);
        const versions: ReturnType<typeof parseDetails>[] = [];
        const films = $s
          .find(".film")
          .map((i, f): SourceFilmInput => {
            const details = parseDetails($(f).find(".film__details").text());
            versions.push(details);
            const credits = text($(f).find(".film__directors").text());
            const year = /(\d{4})\s*$/.exec(credits)?.[1];
            const [title, ...altTitles] = text($(f).find(".film__title").text())
              .split(/\s*⁄\s*|\s+\/\s+/)
              .filter(Boolean);
            if (!title) throw new MarkupError(`CINEMATEK: film without a title on ${day}`);
            return {
              key: `${title}|${credits}`,
              title,
              altTitles,
              // "Kiyoshi Kurosawa, Japon, Pays-Bas 2008": only the first item is a person.
              directors: (credits.split(",")[0] ?? "").split(/&| et |\//)
                .map(text)
                .filter((d) => d && !/^(unknown|anonym\w*|inconnu)$/i.test(d)),
              year: year ? Number(year) : null,
              runtime: details.runtime,
              url,
            };
          })
          .get();
        const label = text($s.find(".screening__program").text()) || null;
        if (films.length === 0) {
          // Talks, lectures and tours have no film block: keep them visible under their own title.
          const title = text($s.find(".card-title").not(".screening__program").first().text()) || label;
          if (!title) throw new MarkupError(`CINEMATEK: screening ${ref} has no title`);
          films.push({ key: `event|${title}`, title, url });
        }
        const v = versions[0];
        const same = v && versions.every((o) => o.audio === v.audio && String(o.subtitles) === String(v.subtitles));
        screenings.push({
          ref,
          films,
          startsAt: toUtc(day, Number(time[1]), Number(time[2])),
          room: text($s.find(".screening__location").text()) || null,
          audio: same ? v.audio : "unknown",
          audioLanguages: same ? v.audioLanguages : [],
          subtitles: same ? v.subtitles : null,
          versionRaw: versions.length ? text($s.find(".film__details").first().text()) : null,
          format: v?.format ?? null,
          label,
          tags: label && /r[ée]trospecti/i.test(label) ? ["retrospective"] : [],
          bookingUrl: url,
        });
      });
  });
  return screenings;
}

export const cinematek: Connector = {
  cinemaId: "cinematek",
  origins: ["https://cinematek.be"],
  async collect(days, http) {
    const url = `https://cinematek.be/programme/calendrier?start-date=${days[0]}&end-date=${addDays(days.at(-1)!, 1)}`;
    return parseCinematek(await http.get(url), days);
  },
};
