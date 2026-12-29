import { expect, it } from "vitest";
import { collect } from "../src/collect";
import type { Connector } from "../src/connectors/types";
import type { FilmDirectory, TmdbDetails } from "../src/match/tmdb";
import { openDb } from "../src/db/client";
import { collectionRun, film, screening, sourceFilm } from "../src/db/schema";

const http = { for: () => ({ get: () => Promise.reject(new Error("no network in tests")) }) };
const show = (ref: string, startsAt: string) => ({ ref, startsAt, films: [{ key: "f", title: "Film" }] });
const source = (cinemaId: string, collectFn: Connector["collect"]): Connector => ({ cinemaId, origins: [], collect: collectFn });

it("isolates failures and keeps previous and past screenings", async () => {
  const db = await openDb(":memory:");
  const run = (hour: string, ...connectors: Connector[]) =>
    collect(db, { http, connectors, directory: null, now: new Date(`2026-12-28T${hour}:00:00Z`) });
  const refs = async () => (await db.select().from(screening)).map((r) => r.id).sort();

  await run(
    "10",
    source("palace", async () => [show("1", "2026-12-28T11:00:00Z"), show("2", "2026-12-28T20:00:00Z")]),
    source("cinematek", async () => { throw new Error("down"); }),
  );
  expect(await refs()).toEqual(["palace:1", "palace:2"]);
  expect((await db.select().from(collectionRun)).map((r) => [r.cinemaId, r.status]).sort()).toEqual([
    ["cinematek", "failed"],
    ["palace", "ok"],
  ]);

  // Screening 1 is over and gone from the site; 2 was cancelled; 3 is new.
  await run("15", source("palace", async () => [show("3", "2026-12-28T21:00:00Z")]));
  expect(await refs()).toEqual(["palace:1", "palace:3"]);

  // A sudden empty programme is suspicious: recorded as a failure, data kept.
  const [result] = await run("16", source("palace", async () => []));
  expect(result.ok).toBe(false);
  expect(await refs()).toEqual(["palace:1", "palace:3"]);
});

it("keeps what is known of a film when TMDB fails", async () => {
  const db = await openDb(":memory:");
  const details: TmdbDetails = {
    id: 1, title: "Film", original_title: "Film", original_language: "en", vote_average: 0, vote_count: 0, poster_path: "/p.jpg",
    production_countries: [], genres: [], images: { logos: [] }, credits: { cast: [], crew: [] },
    alternative_titles: { titles: [] }, translations: { translations: [] },
  };
  const down = () => Promise.reject(new Error("HTTP 503"));
  const working: FilmDirectory = {
    search: async () => [{ id: 1, title: "Film", original_title: "Film" }],
    details: async () => details,
    look: async () => ({ colour: "#c0ffee", lettering: {} }),
  };
  const known = async (directory: FilmDirectory | null) => {
    const connectors = [source("palace", async () => [show("1", "2026-12-28T20:00:00Z")])];
    await collect(db, { http, connectors, directory, now: new Date("2026-12-28T10:00:00Z") });
    const [{ filmId }] = await db.select().from(sourceFilm);
    const { posterPath, colour } = (await db.select().from(film)).find((f) => f.id === filmId)!;
    return { filmId, posterPath, colour };
  };
  const before = await known(working);
  expect(before).toEqual({ filmId: "tmdb:1", posterPath: "/p.jpg", colour: "#c0ffee" });
  expect(await known({ ...working, search: down })).toEqual(before);
  expect(await known(null)).toEqual(before);
  // Without its images, the film still gets the rest.
  const renamed = { ...working, details: async () => ({ ...details, poster_path: "/new.jpg" }), look: down };
  expect(await known(renamed)).toEqual({ ...before, posterPath: "/new.jpg" });
  // A cinema added meanwhile joins the film already matched.
  await collect(db, {
    http, directory: null, now: new Date("2026-12-28T10:00:00Z"),
    connectors: [source("cinematek", async () => [show("1", "2026-12-28T20:00:00Z")])],
  });
  expect((await db.select().from(sourceFilm)).map((f) => f.filmId)).toEqual(["tmdb:1", "tmdb:1"]);
});

it("tries a failing cinema again, as often as asked", async () => {
  const run = async (failures: number) => {
    let tries = 0;
    const flaky = source("palace", async () => {
      if (++tries <= failures) throw new Error("down");
      return [show("1", "2026-12-28T20:00:00Z")];
    });
    const [{ ok }] = await collect(await openDb(":memory:"), { http, connectors: [flaky], directory: null, retryAfter: [0, 0], now: new Date("2026-12-28T10:00:00Z") });
    return [ok, tries];
  };
  expect(await run(0)).toEqual([true, 1]);
  expect(await run(2)).toEqual([true, 3]);
  expect(await run(9)).toEqual([false, 3]);
});

it("updates films without TMDB", async () => {
  const db = await openDb(":memory:");
  for (const runtime of [undefined, 115]) {
    const connectors = [source("palace", async () => [{ ...show("1", "2026-12-28T20:00:00Z"), films: [{ key: "f", title: "Film", runtime }] }])];
    await collect(db, { http, connectors, directory: null, now: new Date("2026-12-28T10:00:00Z") });
  }
  expect((await db.select().from(film)).map((f) => f.runtime)).toEqual([115]);
});
