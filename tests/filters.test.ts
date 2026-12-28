import { describe, expect, it } from "vitest";
import { brusselsClock, clock, inOrder, lanes, noFilters, showsScreening, type Filters } from "../src/filters";
import type { CinemaView, ShowingView } from "../src/view";

const cinema = (cineville: string, ugc: string) =>
  ({ id: "c", passes: { cineville: { status: cineville }, ugc_unlimited: { status: ugc } } }) as unknown as CinemaView;
const showing = (s: Partial<ShowingView> = {}) =>
  ({ filmIds: ["f"], release: "rare", audio: "original", subtitles: ["fr", "nl"], passExceptions: [], ...s }) as ShowingView;
const shows = (f: Partial<Filters>, s = showing(), c = cinema("accepted", "not_accepted")) =>
  showsScreening(s, c, { ...noFilters, ...f });

describe("filters", () => {
  it("hides excluded cinemas", () => expect(shows({ hidden: ["c"] })).toBe(false));
  it("keeps cinemas accepting any chosen pass", () => {
    expect(shows({ passes: ["cineville", "ugc_unlimited"] })).toBe(true);
    expect(shows({ passes: ["ugc_unlimited"] })).toBe(false);
  });
  it("respects a screening that refuses the pass", () =>
    expect(shows({ passes: ["cineville"] }, showing({ passExceptions: ["cineville"] }))).toBe(false));
  it("filters by release", () => {
    expect(shows({ release: "rare" })).toBe(true);
    expect(shows({ release: "wide" })).toBe(false);
  });
  it("filters by version, and does not guess an unknown one", () => {
    expect(shows({ audio: ["original"], subtitles: ["nl"] })).toBe(true);
    expect(shows({ subtitles: ["en"] })).toBe(false);
    expect(shows({ audio: ["original"] }, showing({ audio: "unknown", subtitles: null }))).toBe(false);
    expect(shows({ audio: ["fr"] }, showing({ audio: "silent" }))).toBe(true);
  });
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
