import { describe, expect, it } from "vitest";
import { assignmentKey, matchFilms, type FilmToMatch } from "../src/match/match";
import { cleanTitle, normaliseTitle, sharesDirector } from "../src/match/normalise";
import type { FilmDirectory, TmdbDetails } from "../src/match/tmdb";

const film = (cinemaId: string, title: string, extra: Partial<FilmToMatch> = {}): FilmToMatch => ({
  cinemaId, key: title, title, altTitles: [], directors: [], year: null, runtime: null, ...extra,
});

const details = (id: number, title: string, original: string, director: string, year: number): TmdbDetails => ({
  id, title, original_title: original, original_language: "en", release_date: `${year}-01-01`, runtime: 100,
  overview: "", poster_path: null, alternative_titles: { titles: [] },
  vote_average: 7.4, vote_count: 12, imdb_id: "tt1", production_countries: [{ iso_3166_1: "BE" }], genres: [{ id: 18 }], images: { logos: [] },
  credits: { cast: [{ name: "An Actor", character: "A Role" }], crew: [{ job: "Director", name: director }] },
  translations: { translations: [{ iso_639_1: "nl", iso_3166_1: "NL", data: { title: "", overview: "Korte inhoud" } }] },
});
const directory = (...known: TmdbDetails[]): FilmDirectory => ({
  search: async (q) => known.filter((d) => [d.title, d.original_title].some((t) => normaliseTitle(t).includes(normaliseTitle(q)))),
  details: async (id) => known.find((d) => d.id === id)!,
  look: async () => ({ colour: "#c0ffee", lettering: { en: { path: "/dune.png", ratio: 4 } } }),
});
const idOf = async (films: FilmToMatch[], dir: FilmDirectory | null = null, overrides: Parameters<typeof matchFilms>[1] = []) => {
  const r = await matchFilms(films, overrides, dir);
  return films.map((f) => r.assignments.get(assignmentKey(f)));
};

describe("titles", () => {
  it.each([
    ["Le Noël d'Ernest et Celestine - VFR", "Le Noël d'Ernest et Celestine"],
    ["La Gradiva - EN subt", "La Gradiva"],
    ["Expat Cinema : Fjord", "Fjord"],
    ["Avant-première : Werwulf : La Bête Maudite", "Werwulf : La Bête Maudite"],
    ["Mission - Impossible", "Mission - Impossible"],
  ])("%s", (raw, clean) => expect(cleanTitle(raw)).toBe(clean));
  it("ignores case, accents and punctuation", () =>
    expect(normaliseTitle("ANGRY BIRDS: LA GRANDE ENVOLEE")).toBe(normaliseTitle("Angry Birds - La grande envolée")));
  it("ignores the order of a director's names", () =>
    expect(sharesDirector(["Park Chan-Wook"], ["Chan-wook Park"])).toBe(true));
});

describe("without TMDB", () => {
  it("merges the same film across cinemas", async () => {
    const [a, b, c] = await idOf([
      film("ugc", "FJORD", { directors: ["Cristian Mungiu"] }),
      film("palace", "Fjord", { directors: ["Cristian Mungiu"] }),
      film("galeries", "Expat Cinema : Fjord"),
    ]);
    expect(a).toBe(b);
    expect(b).toBe(c);
  });
  it("keeps homonyms by different directors apart", async () => {
    const [a, b] = await idOf([
      film("ugc", "Suspiria", { directors: ["Luca Guadagnino"] }),
      film("cinematek", "Suspiria", { directors: ["Dario Argento"] }),
    ]);
    expect(a).not.toBe(b);
  });
  it("keeps homonyms of different years apart when no director is known", async () => {
    const r = await matchFilms(
      [film("ugc", "Dune", { key: "1", year: 1984 }), film("palace", "Dune", { key: "2", year: 2021 })],
      [],
      null,
    );
    expect(r.films.size).toBe(2);
  });
  it("recognises directors run together and versions typed in the title", async () => {
    const ids = await idOf([
      film("ugc", "BILLIE", { directors: ["Josie Trinidad", "Jason Hand"] }),
      film("stockel", "Billie", { directors: ["Josie Trinidad Jason Hand"] }),
      film("galeries", "VF Billie", { directors: ["Jason Hand"] }),
    ]);
    expect(new Set(ids).size).toBe(1);
  });
  it("keeps a director's own remake apart, but not a re-release", async () => {
    const by = (year: number, key: string) => film("cinematek", "The Man Who Knew Too Much", { key, year, directors: ["Alfred Hitchcock"] });
    const [first, remake] = await idOf([by(1934, "1"), by(1956, "2")]);
    expect(first).not.toBe(remake);
    const [old, rerelease] = await idOf([by(1956, "1"), by(new Date().getFullYear(), "2")]);
    expect(old).toBe(rerelease);
  });
  it("does not bridge homonyms through an undated entry, in any order", async () => {
    const dune = [1984, null, 2021].map((year, i) => film("c", "Dune", { key: `${i}`, year }));
    for (const order of [[0, 1, 2], [2, 1, 0], [1, 0, 2]]) {
      const r = await matchFilms(order.map((i) => dune[i]), [], null);
      expect(r.assignments.get("c\n0")).not.toBe(r.assignments.get("c\n2"));
    }
  });
  it("merges through an alternative title", async () => {
    const [a, b] = await idOf([
      film("cinematek", "De verachting", { altTitles: ["Le Mépris"], directors: ["Jean-Luc Godard"] }),
      film("palace", "Le Mépris"),
    ]);
    expect(a).toBe(b);
  });
});

describe("with TMDB", () => {
  const dune = details(1, "Dune : Troisième partie", "Dune: Part Three", "Denis Villeneuve", 2026);

  it("merges translated titles through the TMDB identifier", async () => {
    const ids = await idOf(
      [
        film("ugc", "DUNE : TROISIEME PARTIE", { directors: ["Denis Villeneuve"], year: 2026 }),
        film("palace", "Dune : Part Three", { directors: ["Denis Villeneuve"] }),
      ],
      directory(dune),
    );
    expect(ids).toEqual(["tmdb:1", "tmdb:1"]);
  });
  it("prefers no match to a film by another director", async () => {
    const [id] = await idOf([film("nova", "Dune : Part Three", { directors: ["Someone Else"] })], directory(dune));
    expect(id).toMatch(/^local:/);
  });
  it("does not settle for another film by the same director", async () => {
    const other = details(3, "Blade Runner 2049", "Blade Runner 2049", "Denis Villeneuve", 2017);
    const eager: FilmDirectory = { search: async () => [other], details: async () => other, look: () => Promise.reject(new Error("HTTP 404")) };
    const [id] = await idOf([film("nova", "Dune", { directors: ["Denis Villeneuve"] })], eager);
    expect(id).toMatch(/^local:/);
  });
  it("keeps cast, rating and links for the film page", async () => {
    const dune = details(1, "Dune", "Dune", "Denis Villeneuve", 2021);
    const r = await matchFilms([film("nova", "Dune", { directors: ["Denis Villeneuve"] })], [], directory(dune));
    expect(r.films.get("tmdb:1")!.more).toMatchObject({
      cast: [{ name: "An Actor", character: "A Role" }],
      rating: 7.4,
      countries: ["BE"],
      links: [{ url: "https://www.imdb.com/title/tt1/" }, { name: "Letterboxd" }, { name: "TMDB" }],
    });
  });
  it("survives an override that TMDB no longer knows", async () => {
    const gone: FilmDirectory = { search: async () => [], details: () => Promise.reject(new Error("HTTP 404")), look: () => Promise.reject(new Error("HTTP 404")) };
    const r = await matchFilms([film("nova", "Fjord")], [{ title: "Fjord", tmdbId: 9 }], gone);
    expect([...r.assignments.values()]).toEqual(["tmdb:9"]);
  });
  it("searches by year when homonyms hide a new film", async () => {
    const minotaur = details(4, "Minotaur", "Minotaure", "Andrei Zvyagintsev", 2026);
    const crowded: FilmDirectory = { search: async (_, year) => (year === 2026 ? [minotaur] : []), details: async () => minotaur, look: () => Promise.reject(new Error("HTTP 404")) };
    const [id] = await idOf([film("nova", "Minotaur", { directors: ["Andrey Zvyagintsev"], year: 2026 })], crowded);
    expect(id).toBe("tmdb:4");
  });
  it("keeps unmatched shorts visible", async () => {
    const [id] = await idOf([film("nova", "Compil 3")], directory(dune));
    expect(id).toMatch(/^local:compil 3/);
  });
  it("still returns films when TMDB is down", async () => {
    const down: FilmDirectory = { search: () => Promise.reject(new Error("HTTP 503")), details: () => Promise.reject(), look: () => Promise.reject(new Error("HTTP 404")) };
    const r = await matchFilms([film("nova", "Fjord")], [], down);
    expect(r.films.size).toBe(1);
    expect(r.warnings).toHaveLength(1);
  });
  it("applies overrides first", async () => {
    const other = details(2, "Autre", "Other", "X", 1990);
    const films = [film("nova", "Dune : Part Three"), film("palace", "Special")];
    expect(
      await idOf(films, directory(dune, other), [{ title: "Dune: Part Three", tmdbId: 2 }, { title: "Special", tmdbId: null }]),
    ).toEqual(["tmdb:2", "local:special||palace"]);
  });
  it("adds colour, genres and title artwork, unless an override refuses the artwork", async () => {
    const dune = details(1, "Dune", "Dune", "Denis Villeneuve", 2021);
    const films = [film("nova", "Dune", { directors: ["Denis Villeneuve"] })];
    const found = (await matchFilms(films, [], directory(dune))).films.get("tmdb:1")!;
    expect(found).toMatchObject({ colour: "#c0ffee", genres: [18], lettering: { en: { path: "/dune.png", ratio: 4 } } });
    const refused = await matchFilms(films, [{ title: "Dune", tmdbId: 1, lettering: false }], directory(dune));
    expect(refused.films.get("tmdb:1")!.lettering).toBeNull();
  });
});
