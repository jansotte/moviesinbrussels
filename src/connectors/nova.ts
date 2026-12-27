import * as cheerio from "cheerio";
import { toUtc, type Day } from "../domain/time";
import { minutes, people, text } from "./html";
import { MarkupError, type Connector, type SourceFilmInput, type SourceScreeningInput } from "./types";

const SITE = "https://www.nova-cinema.org/";
const codes = (s: string) =>
  (s.match(/\p{L}+/gu) ?? []).map((c) => c.toLowerCase()).map((c) => (c === "ang" ? "en" : c)).filter((c) => c.length === 2);

export function parseNova(html: string, days: Day[]): SourceScreeningInput[] {
  const $ = cheerio.load(html);
  const rows = $('.liste-agenda > .jour, .liste-agenda > [itemtype="https://schema.org/Event"]');
  if (rows.length === 0) throw new MarkupError("Nova: agenda not found");
  const wanted = new Set(days);
  const screenings: SourceScreeningInput[] = [];
  let day = "";
  rows.each((_, el) => {
    const $s = $(el);
    if ($s.hasClass("jour")) {
      const date = /(\d{2})\.(\d{2})\.(\d{4})/.exec($s.text());
      if (!date) throw new MarkupError("Nova: day without a date");
      day = `${date[3]}-${date[2]}-${date[1]}`;
      return;
    }
    if (!wanted.has(day)) return;
    const link = $s.find("h2.titre a").first();
    const title = text(link.text());
    const time = /(\d{1,2}):(\d{2})/.exec($s.find(".dategauche").text());
    if (!title || !time) throw new MarkupError(`Nova: incomplete screening on ${day}`);
    const url = SITE + link.attr("href");

    const describe = (name: string, fiche: ReturnType<typeof $>): SourceFilmInput => ({
      key: `${url}#${name}`,
      title: name,
      directors: people(fiche.find(".realisateur").text()),
      year: Number(text(fiche.find(".annee").text())) || null,
      runtime: minutes(fiche.find(".duree").text()),
      url,
    });
    const fiche = $s.find(".fiche").first();
    // Exhibitions, talks and concerts are listed too, but credit no film.
    if (!fiche.find(".realisateur").length) return;
    const own = $s.find("h2.titre").nextUntil(".titre_courts").filter(".fiche");
    const films = [describe(title, own)];
    // A compilation of shorts, without credits of its own, stays one programme.
    if (own.length)
      $s.find(".titre_courts").each((_, short) => {
        const name = text($(short).contents().not(".visibilite").text());
        films.push(describe(name, $(short).nextAll(".fiche").first()));
      });

    // "vo fr st ang", "fr st ang", "muet", "sans dial"
    const version = text(fiche.text()).split(", ").find((part) => /^(vo|muet|sans dial)\b|\bst\b/i.test(part)) ?? "";
    const [spoken, subtitles] = version.split(/\bst\b/i);
    const silent = /muet|sans dial/i.test(version);
    const original = /^vo\b/i.test(version);
    const notes = $s
      .find("[data-toggle=tooltip]")
      .map((_, n) => text(cheerio.load($(n).attr("title") ?? "").text()))
      .get()
      .join(" ; ");
    screenings.push({
      ref: `${link.attr("href")} ${day} ${time[0]}`,
      films,
      startsAt: toUtc(day, Number(time[1]), Number(time[2])),
      audio: silent ? "silent" : original ? "original" : "unknown",
      audioLanguages: silent ? [] : codes(spoken.replace(/^vo\b/i, "")),
      subtitles: subtitles === undefined ? null : codes(subtitles),
      versionRaw: version || null,
      format: text(fiche.find(".format").text()) || null,
      label: text($s.find(".surtitre").text()) || null,
      tags: /invité/i.test(notes) ? ["event"] : [],
      passExceptions: /cineville non accept/i.test(notes) ? ["cineville"] : [],
      bookingUrl: url,
    });
  });
  return screenings;
}

export const nova: Connector = {
  cinemaId: "nova",
  origins: ["https://www.nova-cinema.org"],
  collect: async (days, http) => parseNova(await http.get(`${SITE}spip.php?page=seances`), days),
};
