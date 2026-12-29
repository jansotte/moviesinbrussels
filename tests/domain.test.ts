import { describe, expect, it } from "vitest";
import { statedTags } from "../src/collect";
import { classify, type FilmScreening } from "../src/domain/classify";
import { dayStatus, publishedThrough, type RunSummary } from "../src/domain/programme";
import { dayRange, minutesInto, programmeWeekStart, toUtc } from "../src/domain/time";
import { resolveAudio } from "../src/queries";

const s = (filmId: string, cinemaId: string, label: string | null = null): FilmScreening => ({ filmId, cinemaId, label });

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
  const release = (all: FilmScreening[], threshold = 3) => classify(all, threshold)(all[0]);
  it("counts distinct cinemas, not screenings", () => {
    expect(release([s("a", "x"), s("a", "y"), s("a", "z"), s("b", "x")])).toBe("wide");
    expect(release([s("b", "x"), s("b", "x"), s("b", "y"), s("a", "z")])).toBe("rare");
  });
  it("uses the configured threshold", () => expect(release([s("a", "x"), s("a", "y")], 2)).toBe("wide"));
  it("does not call a mainstream film rare because only UGC shows it", () => {
    expect(release([s("a", "ugc-toison-dor")])).toBe("wide");
    expect(release([s("a", "ugc-toison-dor", "UGC Family Selection")])).toBe("wide");
    expect(release([s("a", "kinepolis"), s("a", "ugc-toison-dor")])).toBe("wide");
    expect(release([s("a", "ugc-toison-dor"), s("a", "palace")])).toBe("rare");
  });
  it.each(["UGC Kult Selection", "Avant-première"])("trusts UGC's label: %s", (label) => {
    const all = [s("a", "ugc-toison-dor", label), s("a", "ugc-toison-dor")];
    expect(all.map(classify(all, 3))).toEqual(["rare", "wide"]);
  });
});

it("calls French and Dutch versions dubbed only when the film was shot in another language", () => {
  expect(resolveAudio("fr", { originalLanguage: "fr" })).toBe("original");
  expect(resolveAudio("fr", { originalLanguage: "en" })).toBe("fr");
  expect(resolveAudio("nl", { originalLanguage: "fr" })).toBe("nl");
  expect(resolveAudio("fr", { originalLanguage: null })).toBe("fr");
  expect(resolveAudio("original", { originalLanguage: null })).toBe("original");
});

it("takes a screening with no stated version for the original one", () => {
  expect(resolveAudio("unknown", { originalLanguage: "en" })).toBe("original");
  expect(resolveAudio("unknown", { originalLanguage: null })).toBe("original");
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
