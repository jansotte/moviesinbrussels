import { describe, expect, it } from "vitest";
import { brusselsClock, byCinema, byFilm, clock, flipCinema, highlights, inOrder, isOnlyOne, lanes, missed, nextOnMap, NO_GENRE, noFilters, onlyFavourites, printed, showsScreening, startFrom, type Filters } from "../src/filters";
import type { CinemaView, ShowingView, View } from "../src/view";

const cinema = (cineville: string, ugc: string) =>
  ({ id: "c", passes: { cineville: { status: cineville }, ugc_unlimited: { status: ugc } } }) as unknown as CinemaView;
const showing = (s: Partial<ShowingView> = {}) =>
  ({ filmIds: ["f"], release: "rare", audio: "original", subtitles: ["fr", "nl"], passExceptions: [], ...s }) as ShowingView;
const films = { f: { genres: [18] }, short: { genres: [] } } as unknown as View["films"];
const shows = (f: Partial<Filters>, s = showing(), c = cinema("accepted", "not_accepted")) =>
  showsScreening(s, c, films, { ...noFilters, ...f });

describe("filters", () => {
  it("goes from chosen to favourite to neither on the map", () => {
    const steps: Filters[] = [noFilters];
    for (let i = 0; i < 3; i++) steps.push({ ...steps[i], ...nextOnMap(steps[i], "c") });
    expect(steps.map((f) => [f.cinemas, f.favourites])).toEqual([[[], []], [["c"], []], [["c"], ["c"]], [[], []]]);
  });
  it("keeps the chosen cinemas, or all of them", () => {
    expect(shows({ cinemas: ["c"] })).toBe(true);
    expect(shows({ cinemas: ["other"] })).toBe(false);
    expect(shows({})).toBe(true);
  });
  it("starts from the cinemas accepting any chosen pass, then lets them be changed", () => {
    const all = [{ ...cinema("accepted", "not_accepted"), id: "a" }, { ...cinema("not_accepted", "accepted"), id: "b" }];
    expect(startFrom(["cineville", "ugc_unlimited"], all).cinemas).toEqual(["a", "b"]);
    const start = { ...noFilters, ...startFrom(["cineville"], all) };
    expect(flipCinema(start, "b")).toEqual({ cinemas: ["a", "b"], startedFrom: ["cineville"] });
    expect(flipCinema(start, "a")).toEqual({ cinemas: [], startedFrom: [] });
  });
  it("respects a screening that refuses the pass, except where the pass is never accepted", () => {
    const refused = showing({ passExceptions: ["cineville"] });
    expect(shows({ startedFrom: ["cineville"] }, refused)).toBe(false);
    expect(shows({ startedFrom: ["cineville", "ugc_unlimited"] }, refused, cinema("accepted", "accepted"))).toBe(true);
    expect(shows({ startedFrom: ["ugc_unlimited"] }, refused)).toBe(true);
  });
  it("keeps films of any chosen genre, or of none", () => {
    expect(shows({ genres: [18, 35] })).toBe(true);
    expect(shows({ genres: [35] })).toBe(false);
    expect(shows({ genres: [NO_GENRE] })).toBe(false);
    expect(shows({ genres: [NO_GENRE] }, showing({ filmIds: ["short"] }))).toBe(true);
  });
  it("filters by version, and does not guess unstated subtitles", () => {
    expect(shows({ audio: ["original"], subtitles: ["nl"] })).toBe(true);
    expect(shows({ subtitles: ["en"] })).toBe(false);
    expect(shows({ subtitles: ["nl"] }, showing({ subtitles: null }))).toBe(false);
    expect(shows({ audio: ["fr"] }, showing({ audio: "silent" }))).toBe(true);
  });
});

describe("highlights", () => {
  const film = (year: number, more = {}) => ({ year, runtime: 90, poster: "p", ...more });
  const known = { old: film(1960), older: film(1927), fresh: film(2026), recent: film(2025), short: film(1950, { runtime: 12 }), bare: film(1950, { poster: null }) };
  const at = (id: string, start: number, more = {}) => showing({ filmIds: [id], start, day: "2026-12-29", tags: [], ...more });
  const ids = (days: ShowingView[][], count?: number) => highlights(days, known as unknown as View["films"], count).map((s) => s.filmIds[0]);
  it("prefers older films, shown in time order", () => {
    const day = [at("fresh", 600), at("old", 1200), at("older", 900), at("old", 1300)];
    expect(ids([day])).toEqual(["fresh", "older", "old"]);
    expect(ids([day], 2)).toEqual(["older", "old"]);
  });
  it("prefers special screenings of recent films too", () =>
    expect(ids([[at("recent", 600), at("fresh", 700, { tags: ["preview"] })]], 1)).toEqual(["fresh"]));
  it("leaves out wide releases, shorts, double bills and films without a poster", () =>
    expect(ids([[at("old", 600, { release: "wide" }), at("short", 700), at("bare", 800), at("old", 900, { filmIds: ["old", "older"] })]])).toEqual([]));
  it("fills the gaps with the next day", () => expect(ids([[at("old", 1200)], [at("older", 600), at("old", 700)]])).toEqual(["old", "older"]));
});

it("says a screening is the only one, except for a recent film", () => {
  const known = { old: { year: 1960 }, fresh: { year: 2026 }, undated: { year: null } } as unknown as View["films"];
  const at = (id: string) => showing({ filmIds: [id], day: "2026-12-29" });
  const only = (...week: ShowingView[]) => isOnlyOne(week[0], { showings: week, films: known });
  expect(only(at("old"), at("fresh"))).toBe(true);
  expect(only(at("old"), at("old"))).toBe(false);
  expect(only(at("fresh"))).toBe(false);
  expect(only(at("undated"))).toBe(false);
});

it("prints rare films with a poster and a text, the only screenings first, on different days", () => {
  const film = (year: number, more = {}) => ({ year, runtime: 90, poster: "p", synopsis: "s", ...more });
  const known = { a: film(1960), b: film(1961), c: film(1962), fresh: film(2026), bare: film(1950, { poster: null }) } as unknown as View["films"];
  const at = (id: string, day: string, more = {}) => showing({ filmIds: [id], day, start: 600, ...more });
  const showings = [at("fresh", "2026-12-29"), at("a", "2026-12-29"), at("b", "2026-12-29"), at("bare", "2026-12-30"), at("c", "2026-12-31"), at("c", "2026-12-31", { release: "wide" })];
  const ids = (count?: number) => printed(showings, { showings, films: known }, count).map((s) => s.filmIds[0]);
  expect(ids(1)).toEqual(["a"]);
  expect(ids()).toEqual(["a", "b", "fresh", "c"]);
  const spread = [at("a", "2026-12-29"), at("b", "2026-12-29"), at("c", "2026-12-31")];
  expect(printed(spread, { showings: spread, films: known }, 2).map((s) => s.filmIds[0])).toEqual(["a", "c"]);
  // "a" was also shown earlier today: not its only screening.
  expect(printed(spread, { showings: [...spread, at("a", "2026-12-29")], films: known }, 1).map((s) => s.filmIds[0])).toEqual(["b"]);
});

it("knows when only the favourites are chosen", () => {
  const only = (cinemas: string[], favourites: string[]) => onlyFavourites({ ...noFilters, cinemas, favourites });
  expect(only(["b", "a"], ["a", "b"])).toBe(true);
  expect(only(["a"], ["a", "b"])).toBe(false);
  expect(only(["a", "c"], ["a", "b"])).toBe(false);
  expect(only([], [])).toBe(false);
});

it("lists the films still to come by title, those shown together as one", () => {
  const films = { z: { title: "Zoo" }, e: { title: "Été" }, a: { title: "Alien" } } as unknown as View["films"];
  const at = (start: number, ...filmIds: string[]) => showing({ start, filmIds });
  const list = [at(600, "a"), at(1200, "z"), at(600, "z"), at(1200, "e"), at(1200, "a", "z")];
  const titles = (now: number | null) => byFilm(list, films, now).map((f) => [f.title, f.showings.length]);
  expect(titles(null)).toEqual([["Alien", 1], ["Alien + Zoo", 1], ["Été", 1], ["Zoo", 2]]);
  expect(titles(900)).toEqual([["Alien + Zoo", 1], ["Été", 1], ["Zoo", 2]]);
});

it("sets apart a screening that refuses a pass", () => {
  const list = [showing({}), showing({ passExceptions: ["cineville"] }), showing({})];
  expect(byCinema(list).map((l) => l.length)).toEqual([2, 1]);
});

it("puts favourites first, in the chosen order", () => {
  const ids = (favourites: string[]) => inOrder([{ id: "a" }, { id: "b" }, { id: "c" }], favourites).map((c) => c.id);
  expect(ids([])).toEqual(["a", "b", "c"]);
  expect(ids(["c", "b"])).toEqual(["c", "b", "a"]);
});

it("reads the Brussels clock through daylight saving", () => {
  expect(brusselsClock(Date.parse("2027-03-28T10:00:00Z"))).toEqual({ today: "2027-03-28", minutes: 720 });
  expect(brusselsClock(Date.parse("2026-10-25T22:30:00Z"))).toEqual({ today: "2026-10-25", minutes: 1410 });
});

it("stacks only what overlaps", () =>
  expect(lanes([{ start: 0, end: 90 }, { start: 60, end: 120 }, { start: 90, end: 180 }])).toEqual([0, 1, 0]));
it("shows times after midnight", () => expect(clock(1455)).toBe("00:15"));
it("leaves latecomers a quarter of an hour", () => expect([1094, 1095].map((now) => missed({ start: 1080 }, now))).toEqual([false, true]));
