import { expect, it } from "vitest";
import { parseRobots } from "../src/robots";

const UA = "personal-timetable/0.1";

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
