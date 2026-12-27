import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseCinematek } from "../src/connectors/cinematek";
import { parsePalaceDay, parsePalaceFilm } from "../src/connectors/palace";
import { MarkupError, screeningSchema } from "../src/connectors/types";
import { parseUgcDay } from "../src/connectors/ugc";
import { parseVersion } from "../src/connectors/version";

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
      tags: [],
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
