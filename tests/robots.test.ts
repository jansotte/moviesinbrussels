import { expect, it, vi } from "vitest";
import { PoliteHttp } from "../src/http";
import { parseRobots } from "../src/robots";

const UA = "personal-timetable";

it("applies the longest matching rule, with wildcards", () => {
  const r = parseRobots("User-agent: *\nDisallow: /*?*\nAllow: /*?page=*\nDisallow: /films/\nCrawl-delay: 5", UA);
  expect(r.allows("/programme")).toBe(true);
  expect(r.allows("/programme?date=1")).toBe(false);
  expect(r.allows("/programme?page=2")).toBe(true);
  expect(r.allows("/films/x")).toBe(false);
  expect(r.crawlDelayMs).toBe(5000);
});
it("ignores rules for other agents and empty Disallow", () => {
  const r = parseRobots("User-agent: GPTBot\nUser-agent: CCBot\nDisallow: /\n\nUser-agent: *\nDisallow:", UA);
  expect(r.allows("/anything")).toBe(true);
});
it("honours a full block", () => expect(parseRobots("User-agent: *\nDisallow: /*", UA).allows("/events")).toBe(false));
it("supports end anchors", () => {
  const r = parseRobots("User-agent: *\nDisallow: /*/return$", UA);
  expect(r.allows("/a/return")).toBe(false);
  expect(r.allows("/a/return/b")).toBe(true);
});
it("matches exact ends and several wildcards", () => {
  const r = parseRobots("User-agent: *\nDisallow: /a$\nDisallow: /b*c*d$", UA);
  expect(["/a", "/ab", "/bcd", "/b1c2d", "/bd", "/bcdx"].map(r.allows)).toEqual([false, true, false, false, true, true]);
});
it("is not frozen by a rule full of wildcards", () => {
  const r = parseRobots(`User-agent: *\nDisallow: /${"*a".repeat(5000)}$`, UA);
  expect(r.allows(`/${"a".repeat(4000)}b`)).toBe(true);
});
it("gives up on a cinema asking for an endless delay", async () => {
  const fetch = vi.fn(async () => new Response("User-agent: *\nCrawl-delay: 86400"));
  vi.stubGlobal("fetch", fetch);
  await expect(new PoliteHttp().for(["https://a.test"]).get("https://a.test/films")).rejects.toThrow("86400 s");
  expect(fetch).toHaveBeenCalledTimes(1);
  vi.unstubAllGlobals();
});

it("asks for robots.txt again after a network failure", async () => {
  const fetch = vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(new TypeError("fetch failed"));
  fetch.mockImplementation(async (url) => new Response(String(url).endsWith("robots.txt") ? "" : "page"));
  const http = new PoliteHttp().for(["https://a.test"]);
  await expect(http.get("https://a.test/x")).rejects.toThrow("fetch failed");
  expect(await http.get("https://a.test/x")).toBe("page");
  vi.restoreAllMocks();
});
