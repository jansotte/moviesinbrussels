import { describe, expect, it } from "vitest";
import { brusselsClock, clock, highlights, inOrder, isOnlyOne, lanes, missed, NO_GENRE, noFilters, showsScreening, type Filters } from "../src/filters";
import type { CinemaView, ShowingView, View } from "../src/view";

const cinema = (cineville: string, ugc: string) =>
  ({ id: "c", passes: { cineville: { status: cineville }, ugc_unlimited: { status: ugc } } }) as unknown as CinemaView;
const showing = (s: Partial<ShowingView> = {}) =>
  ({ filmIds: ["f"], release: "rare", audio: "original", subtitles: ["fr", "nl"], passExceptions: [], ...s }) as ShowingView;
const films = { f: { genres: [18] }, short: { genres: [] } } as unknown as View["films"];
const shows = (f: Partial<Filters>, s = showing(), c = cinema("accepted", "not_accepted")) =>
  showsScreening(s, c, films, { ...noFilters, ...f });

describe("filters", () => {
  it("hides excluded cinemas", () => expect(shows({ hidden: ["c"] })).toBe(false));
  it("keeps cinemas accepting any chosen pass", () => {
    expect(shows({ passes: ["cineville", "ugc_unlimited"] })).toBe(true);
    expect(shows({ passes: ["ugc_unlimited"] })).toBe(false);
  });
  it("respects a screening that refuses the pass", () =>
    expect(shows({ passes: ["cineville"] }, showing({ passExceptions: ["cineville"] }))).toBe(false));
  it("keeps films of any chosen genre, or of none", () => {
    expect(shows({ genres: [18, 35] })).toBe(true);
    expect(shows({ genres: [35] })).toBe(false);
    expect(shows({ genres: [NO_GENRE] })).toBe(false);
    expect(shows({ genres: [NO_GENRE] }, showing({ filmIds: ["short"] }))).toBe(true);
  });
  it("filters by version, and does not guess an unknown one", () => {
    expect(shows({ audio: ["original"], subtitles: ["nl"] })).toBe(true);
    expect(shows({ subtitles: ["en"] })).toBe(false);
    expect(shows({ audio: ["original"] }, showing({ audio: "unknown", subtitles: null }))).toBe(false);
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
