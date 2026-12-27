import { statedTags } from "../src/collect";
import { describe, expect, it } from "vitest";
import { classifyFilms, isDailyPick, type FilmScreening, type PickContext } from "../src/domain/classify";
import { dayStatus, publishedThrough, type RunSummary } from "../src/domain/programme";
import { dayRange, minutesInto, programmeWeekStart, toUtc } from "../src/domain/time";

const s = (filmId: string, cinemaId: string, day: string, label: string | null = null): FilmScreening => ({
  filmId, cinemaId, day, label, tags: [],
});

describe("time", () => {
  it("handles summer time and the change of clocks", () => {
    expect(toUtc("2026-12-28", 20, 0)).toBe("2026-12-28T19:00:00Z");
    expect(toUtc("2027-03-27", 20, 0)).toBe("2027-03-27T19:00:00Z");
    expect(toUtc("2027-03-28", 20, 0)).toBe("2027-03-28T18:00:00Z");
  });
  it("places an end after midnight beyond 24:00", () =>
    expect(minutesInto("2026-12-28", "2026-12-28T23:30:00Z")).toBe(24 * 60 + 30));
  it("starts programme weeks on Wednesday", () => {
    expect(programmeWeekStart("2026-12-28")).toBe("2026-12-23");
    expect(programmeWeekStart("2026-12-30")).toBe("2026-12-30");
  });
});

describe("wide or rare", () => {
  const all = [s("a", "x", "1"), s("a", "y", "2"), s("a", "z", "3"), s("b", "x", "1"), s("b", "x", "2"), s("b", "y", "2")];
  it("counts distinct cinemas, not screenings", () =>
    expect(Object.fromEntries(classifyFilms(all, 3))).toEqual({ a: "wide", b: "rare" }));
  it("uses the configured threshold", () => expect(classifyFilms(all, 2).get("b")).toBe("wide"));
});

describe("daily picks", () => {
  const monday = "2026-12-28";
  const pick = (screening: FilmScreening, history: FilmScreening[], extra: Partial<PickContext> = {}) =>
    isDailyPick(screening, {
      history: [screening, ...history],
      release: new Map([[screening.filmId, "rare"]]),
      from: monday,
      observed: () => true,
      isUgc: (id) => id.startsWith("ugc"),
      ugcCinemaIds: ["ugc-1", "ugc-2"],
      ...extra,
    });

  it("includes rare films outside UGC, not wide releases", () => {
    expect(pick(s("a", "nova", monday), [])).toBe(true);
    expect(pick(s("a", "nova", monday), [], { release: new Map([["a", "wide"]]) })).toBe(false);
  });
  it("leaves out a mainstream film showing only at UGC", () =>
    expect(pick(s("a", "ugc-1", monday), ["23", "24", "25"].map((d) => s("a", "ugc-2", `2026-12-${d}`)))).toBe(false));
  it("includes what UGC labels as Kult or preview", () =>
    expect(pick(s("a", "ugc-1", monday, "UGC Kult Selection"), [], { observed: () => false })).toBe(true));
  it("includes a real one-off", () => expect(pick(s("a", "ugc-1", monday), [])).toBe(true));
  it("leaves out a film ending its run", () =>
    expect(pick(s("a", "ugc-1", monday), ["16", "17", "18"].map((d) => s("a", "ugc-1", `2026-12-${d}`)))).toBe(false));
  it("does not count a cinema where the film no longer shows", () =>
    expect(pick(s("a", "ugc-1", monday), [s("a", "palace", "2026-12-20")], { observed: () => false })).toBe(false));
  it("does not guess when earlier days were never collected", () =>
    expect(pick(s("a", "ugc-1", monday), [], { observed: (_, day) => day >= monday })).toBe(false));
});

describe("programme status", () => {
  const days = dayRange("2026-12-28", 7); // Monday to Sunday
  it("does not take a few early announcements for a published week", () =>
    expect(publishedThrough(days, new Set([...days.slice(0, 4)]), true)).toBe("2026-12-29"));
  it("does not take one early Wednesday for a published week", () => {
    const thursday = dayRange("2026-12-31", 7);
    expect(publishedThrough(thursday, new Set(thursday), true)).toBe("2027-01-05");
  });
  it("recognises a published week", () => expect(publishedThrough(days, new Set(days), true)).toBe("2027-01-03"));
  it("trusts cinemas that publish months ahead", () => expect(publishedThrough(days, new Set(), false)).toBe("2027-01-03"));

  const ok: RunSummary = {
    status: "ok", finishedAt: "", fromDay: days[0], toDay: days[6], publishedThrough: "2026-12-29",
  };
  const failed: RunSummary = { ...ok, status: "failed", publishedThrough: null };
  it.each([
    ["screenings", days[0], 3, true, ok, failed],
    ["none", days[0], 0, true, ok, ok],
    ["not_published", days[3], 0, true, ok, ok],
    ["failed", days[0], 0, true, ok, failed],
    ["failed", days[0], 0, true, undefined, failed],
    ["not_covered", days[0], 0, false, undefined, undefined],
  ] as const)("%s", (expected, day, count, covered, lastOk, last) =>
    expect(dayStatus(day, count, covered, lastOk, last)).toBe(expected));
});

it("only tags what the source states", () => {
  expect(statedTags("Avant-première ; Werwulf")).toEqual(["preview"]);
  expect(statedTags("Rétrospective James Gray")).toEqual(["retrospective"]);
  expect(statedTags("Brussels Jazz Festival")).toEqual(["festival"]);
  expect(statedTags("Classics ; Cold War")).toEqual([]);
});
