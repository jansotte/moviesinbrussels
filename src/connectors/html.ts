import * as cheerio from "cheerio";
import type { Day } from "../domain/time";
import type { Http, SourceFilmInput, SourceScreeningInput } from "./types";

export const text = (s: string) => s.replace(/\s+/g, " ").trim();

/** "Javier Ambrossi & Javier Calvo" */
export const people = (s: string) =>
  s
    .split(/,|&| et /)
    .map(text)
    .filter((name) => name && !/^(unknown|anonym\w*|inconnu)$/i.test(name));

/** "2h35", "1h", "155", "111 min" to minutes. */
export function minutes(s: string): number | null {
  const m = /(\d+)\s*h\s*(\d{1,2})?/i.exec(s);
  if (m) return Number(m[1]) * 60 + Number(m[2] ?? 0);
  return Number(/\d+/.exec(s)?.[0]) || null;
}

/** Visible text of a page, one entry per text node, in reading order. */
export function textLines(html: string): string[] {
  const $ = cheerio.load(html);
  $("script, style").remove();
  const lines: string[] = [];
  const walk = (nodes: ReturnType<typeof $.root>) =>
    nodes.contents().each((_, n) => {
      if (n.type === "text") lines.push(text(n.data));
      else walk($(n) as never);
    });
  walk($("body") as never);
  return lines.filter(Boolean);
}

/** The entry of `lines` that follows one of the labels. */
export function valueAfter(lines: string[], ...labels: string[]): string {
  const i = lines.findIndex((l) => labels.includes(l.toLowerCase().replace(/\s*:$/, "")));
  return i < 0 ? "" : (lines[i + 1] ?? "");
}

/** "28/12" is written without a year: the day of the window it matches, if any. */
export const dayFrom = (days: Day[], dayOfMonth: number, month: number): Day | undefined =>
  days.find((d) => d.endsWith(`-${String(month).padStart(2, "0")}-${String(dayOfMonth).padStart(2, "0")}`));

type Details = Partial<SourceFilmInput> & { version?: Partial<SourceScreeningInput> };

/** Completes screenings with what only the film's own page gives. Pages are reused for a week. */
export async function addDetails(screenings: SourceScreeningInput[], http: Http, parse: (html: string) => Details) {
  const pages = new Map<string, Details>();
  for (const screening of screenings) {
    for (const film of screening.films) {
      if (!film.url) continue;
      if (!pages.has(film.url)) {
        // A missing film page must not cost the cinema its programme.
        const details = await http.get(film.url, { maxAgeHours: 24 * 7 }).then(parse).catch((error) => {
          console.warn(`${film.title}: ${error instanceof Error ? error.message : error}`);
          return {};
        });
        pages.set(film.url, details);
      }
      const { version, ...details } = pages.get(film.url)!;
      Object.assign(film, details);
      Object.assign(screening, version);
    }
  }
  return screenings;
}
