import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseCinebel } from "../src/connectors/cinebel";
import { parseCinematek } from "../src/connectors/cinematek";
import { parseFlagey } from "../src/connectors/flagey";
import { parseGaleries, parseGaleriesFilm } from "../src/connectors/galeries";
import { parseNova } from "../src/connectors/nova";
import { parsePalaceDay, parsePalaceFilm } from "../src/connectors/palace";
import { parseRitcs, parseRitcsFilm } from "../src/connectors/ritcs";
import { parseStockel } from "../src/connectors/stockel";
import { MarkupError, screeningSchema } from "../src/connectors/types";
import { parseUgcDay } from "../src/connectors/ugc";
import { parseVendome, parseVendomeFilm } from "../src/connectors/vendome";
import { parseVersion } from "../src/connectors/version";

import { dayRange } from "../src/domain/time";

const fixture = (name: string) => readFileSync(`tests/fixtures/${name}`, "utf8");

describe("version codes", () => {
  it.each([
    ["VF", "fr", ["fr"], null],
    ["VFR", "fr", ["fr"], null],
    ["VFstNL", "fr", ["fr"], ["nl"]],
    ["VFnst", "fr", ["fr"], []],
    ["VNL", "nl", ["nl"], null],
    ["VO", "original", [], null],
    ["VOstBIL", "original", [], ["fr", "nl"]],
    ["VOF st EN", "original", ["fr"], ["en"]],
    ["VO RO/NO/EN ST FR/NL", "original", ["ro", "no", "en"], ["fr", "nl"]],
    ["?", "unknown", [], null],
  ])("%s", (raw, audio, audioLanguages, subtitles) => {
    expect(parseVersion(raw)).toEqual({ audio, audioLanguages, subtitles });
  });
});

it("refuses links that are not web addresses", () => {
  const screening = { ref: "1", films: [{ key: "a", title: "A" }], startsAt: "2026-12-28T10:00:00Z" };
  expect(screeningSchema.safeParse({ ...screening, bookingUrl: "https://example.org" }).success).toBe(true);
  expect(screeningSchema.safeParse({ ...screening, bookingUrl: "javascript:alert(1)" }).success).toBe(false);
});

describe("UGC", () => {
  const day = parseUgcDay(fixture("ugc-day.html"), "2026-12-29", 1);

  it("reads every screening of the day", () => {
    expect(day).toHaveLength(18);
    expect(day[3]).toEqual({
      ref: "320011217121",
      films: [
        {
          key: "10598",
          title: "I PLAY ROCKY",
          directors: ["Peter Farrelly"],
          year: 2026,
          runtime: 128,
          url: "https://www.ugc.be/film_i_play_rocky_10598.html",
        },
      ],
      startsAt: "2026-12-29T09:30:00Z",
      endsAt: "2026-12-29T11:58:00Z",
      room: "Salle 6",
      audio: "original",
      audioLanguages: [],
      subtitles: ["fr", "nl"],
      versionRaw: "VOstBIL",
      label: null,
      bookingUrl: "https://www.ugc.be/reservationSeances.html?id=320011217121",
    });
  });
  it("reads the room wherever it is displayed", () => expect(day[0].room).toBe("Salle Prestige"));
  it("puts an end after midnight on the next day", () => {
    const late = fixture("ugc-day.html").replace("(fin 12:58)", "(fin 00:15)");
    expect(parseUgcDay(late, "2026-12-29", 1)[3].endsAt).toBe("2026-12-29T23:15:00Z");
  });
  it("returns nothing for a day without screenings", () =>
    expect(parseUgcDay(fixture("ugc-empty-day.html"), "2027-01-04", 2)).toEqual([]));
  it("fails on unknown markup and on an empty answer", () => {
    expect(() => parseUgcDay("<p>Maintenance</p>", "2026-12-29", 1)).toThrow(MarkupError);
    expect(() => parseUgcDay("", "2026-12-29", 1)).toThrow(MarkupError);
  });
});

describe("Palace", () => {
  it("reads every screening of the day", () => {
    const day = parsePalaceDay(fixture("palace-day.html"), "2026-12-28");
    expect(day).toHaveLength(19);
    expect(day[3]).toMatchObject({
      ref: "F3001000023LEPABEL",
      films: [{ key: "la-bola-negra", title: "La Bola Negra" }],
      startsAt: "2026-12-28T10:30:00Z",
      room: "Salle 1",
      audioLanguages: ["es", "en"],
      subtitles: ["fr", "nl"],
      bookingUrl: "https://tickets.cinema-palace.be/performance/F3001000023LEPABEL",
    });
  });
  it("reads the film page", () =>
    expect(parsePalaceFilm(fixture("palace-film.html"))).toEqual({
      directors: ["Javier Ambrossi", "Javier Calvo"],
      year: 2026,
      runtime: 155,
    }));
  it("fails on unknown markup", () => expect(() => parsePalaceDay("<p>Oops</p>", "2026-12-28")).toThrow(MarkupError));
});

describe("CINEMATEK", () => {
  const parse = (...days: string[]) => parseCinematek(fixture("cinematek-calendar.html"), days);

  it("reads only the requested days", () => {
    expect(parse("2026-12-28")).toHaveLength(4);
    expect(parse("2026-12-31")).toEqual([]);
  });
  it("reads a screening and its titles in several languages", () =>
    expect(parse("2026-12-28")[0]).toMatchObject({
      ref: "469860",
      films: [
        {
          title: "La Joyeuse Divorcée",
          altTitles: ["The Gay Divorcee"],
          directors: ["Mark Sandrich"],
          year: 1934,
          runtime: 104,
        },
      ],
      startsAt: "2026-12-28T17:00:00Z",
      room: "Plateau",
      audio: "original",
      subtitles: ["fr", "nl"],
      label: "Classics",
    }));
  it("keeps every film of a programme of shorts", () => {
    const shorts = parse("2026-12-29").find((s) => s.ref === "470773")!;
    expect(shorts.films).toHaveLength(7);
    expect(shorts).toMatchObject({ audio: "silent", subtitles: [] });
  });
  it("does not invent a director", () =>
    expect(parse("2026-12-29").find((s) => s.ref === "470770")!.films[0].directors).toEqual([]));
  it("fails on unknown markup", () => expect(() => parseCinematek("<p>Oops</p>", [])).toThrow(MarkupError));
});

const week = dayRange("2026-12-28", 7);
const january = dayRange("2027-01-07", 14);

describe("Galeries", () => {
  const all = parseGaleries(fixture("galeries-agenda.html"), week);
  it("reads today, tomorrow and dated days", () =>
    expect(new Set(all.map((s) => s.startsAt.slice(0, 10)))).toEqual(
      new Set(["2026-12-28", "2026-12-29", "2026-12-30", "2027-01-01"]),
    ));
  it("separates the series from the film's title", () =>
    expect(all[1]).toMatchObject({
      films: [{ title: "Le Corset", directors: ["Louis Clichy"] }],
      startsAt: "2026-12-28T10:45:00Z",
      room: "Salle 2",
      subtitles: ["en"],
      label: "Expat Cinema",
    }));
  it("reads the film page", () =>
    expect(parseGaleriesFilm(fixture("galeries-film.html"))).toEqual({ year: 2026, runtime: 155 }));
});

describe("Flagey", () => {
  it("keeps the cinema and leaves out the concerts", () => {
    const all = parseFlagey(fixture("flagey-shop.html"), week);
    expect(all.every((s) => s.room === "Studio 5")).toBe(true);
    expect(all[0]).toMatchObject({
      films: [{ title: "Wild Horse Nine", directors: ["Martin McDonagh"] }],
      startsAt: "2026-12-28T13:00:00Z",
      bookingUrl: "https://ticketshop.ticketmatic.com/flagey/shop/event/948752705691",
    });
  });
});

describe("Vendôme", () => {
  it("reads the times of each film", () => {
    const all = parseVendome(fixture("vendome-timetable.html"), week);
    expect(all.filter((s) => s.films[0].title === "I Play Rocky").map((s) => s.startsAt)).toEqual([
      "2026-12-28T14:55:00Z",
      "2026-12-28T17:40:00Z",
      "2026-12-29T14:55:00Z",
      "2026-12-29T20:15:00Z",
    ]);
  });
  it("reads the film page", () =>
    expect(parseVendomeFilm(fixture("vendome-film.html"))).toEqual({
      directors: ["Javier Ambrossi", "Javier Calvo"],
      year: 2026,
      runtime: 155,
      version: { audio: "original", audioLanguages: [], subtitles: ["fr", "nl"], versionRaw: "VO ST-BIL" },
    }));
});

describe("Nova", () => {
  const all = parseNova(fixture("nova-agenda.html"), january);
  it("reads a double bill", () =>
    expect(all[0]).toMatchObject({
      films: [
        { title: "L’extraordinaire voyage de Mister Jack", year: 2025, runtime: 58 },
        { title: "En cas de dépressurisation", year: 2009, runtime: 46 },
      ],
      startsAt: "2027-01-07T18:30:00Z",
      subtitles: ["en"],
      tags: ["event"],
    }));
  it("reads several languages", () =>
    expect(all[1]).toMatchObject({ audio: "original", audioLanguages: ["fr", "en", "es"], subtitles: ["fr", "en"] }));
  it("leaves out what is not a film", () =>
    expect(all.map((s) => s.films[0].title)).not.toContain("Expo Joost Rekveld"));
});

describe("RITCS", () => {
  it("splits title, year and director", () =>
    expect(parseRitcs(fixture("ritcs-events.html"), january)[0]).toMatchObject({
      films: [{ title: "Sanatorium", year: 2025, directors: ["Gar O’Rourke"] }],
      startsAt: "2027-01-07T18:00:00Z",
    }));
  it("reads the version on the film page", () =>
    expect(parseRitcsFilm(fixture("ritcs-film.html"))).toMatchObject({
      runtime: 103,
      version: { audioLanguages: ["en"], subtitles: ["fr"] },
    }));
  it("tells several spoken languages from the subtitles", () => {
    const page = fixture("ritcs-film.html").replace("English language, French subtitles", "French, English language, Dutch subtitles");
    expect(parseRitcsFilm(page).version).toMatchObject({ audioLanguages: ["en", "fr"], subtitles: ["nl"] });
  });
});

describe("Le Stockel", () => {
  it("reads the weekly table", () => {
    const all = parseStockel(fixture("stockel-timetable.html"), week);
    expect(all.filter((s) => s.films[0].title.startsWith("Angry Birds")).map((s) => s.startsAt)).toEqual([
      "2026-12-28T12:00:00Z",
      "2026-12-29T14:45:00Z",
      "2026-12-31T11:00:00Z",
    ]);
    expect(all[0].audio).toBe("fr");
  });
  it("fails rather than lose a time it cannot read", () => {
    const odd = fixture("stockel-timetable.html").replace("13h00", "13 heures");
    expect(() => parseStockel(odd, week)).toThrow(MarkupError);
  });
});

describe("Aventure, through Cinebel", () => {
  it("reads the film and its times", () => {
    const all = parseCinebel(fixture("cinebel-aventure.html"), week, "https://cinema-aventure.be/");
    expect(all.find((s) => s.films[0].title.startsWith("Billie"))).toMatchObject({
      films: [{ altTitles: ["Hexed"], directors: ["Josie Trinidad"], year: 2026, runtime: 93 }],
      startsAt: "2026-12-28T12:40:00Z",
      audio: "fr",
    });
    expect(all.find((s) => s.films[0].title.startsWith("Changer"))).toMatchObject({ audio: "original", subtitles: ["nl"] });
  });
  it("knows that 0h is no running time", () => {
    const all = parseCinebel(fixture("cinebel-aventure.html").replaceAll("1h33", "0h"), week, "");
    expect(all.find((s) => s.films[0].title.startsWith("Billie"))?.films[0].runtime).toBeNull();
  });
});

it("fails on unknown markup everywhere", () => {
  for (const parse of [parseGaleries, parseFlagey, parseVendome, parseNova, parseRitcs, parseStockel, parseCinebel])
    expect(() => parse("<p>Oops</p>", week, "")).toThrow(MarkupError);
});
