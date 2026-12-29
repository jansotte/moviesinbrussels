import { createHash } from "node:crypto";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { config } from "./config";
import type { Http } from "./connectors/types";
import { parseRobots, type Robots } from "./robots";

/** Name looked up in robots.txt. */
const PRODUCT = "personal-timetable";
const USER_AGENT = `Mozilla/5.0 (compatible; ${PRODUCT}/0.1)`;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const request = (url: string, redirect: RequestRedirect) =>
  fetch(url, { redirect, headers: { "User-Agent": USER_AGENT }, signal: AbortSignal.timeout(20_000) });

/**
 * The only way connectors reach the network: known origins only, robots.txt first, one
 * request at a time per host with a delay. TLS verification is never disabled.
 */
export class PoliteHttp {
  private queues = new Map<string, Promise<unknown>>();
  private robots = new Map<string, Promise<Robots>>();
  private lastRequest = new Map<string, number>();

  for(origins: string[]): Http {
    return { get: (url, { maxAgeHours = 0 } = {}) => this.get(url, origins, maxAgeHours) };
  }

  private async get(url: string, origins: string[], maxAgeHours: number, redirects = 3): Promise<string> {
    const { origin, pathname, search } = new URL(url);
    if (!origins.includes(origin)) throw new Error(`Unexpected address: ${url}`);
    const file = join(config.cacheDir, createHash("sha256").update(url).digest("hex") + ".html");
    if (maxAgeHours > 0) {
      const age = await stat(file).then((s) => Date.now() - s.mtimeMs, () => Infinity);
      if (age < maxAgeHours * 36e5) return readFile(file, "utf8");
    }
    const robots = await this.robotsFor(origin);
    if (!robots.allows(pathname + search)) throw new Error(`Disallowed by robots.txt: ${url}`);
    // Obeying a longer delay would hold back every other cinema.
    if (robots.crawlDelayMs > 30_000) throw new Error(`robots.txt asks for ${robots.crawlDelayMs / 1000} s between requests: ${url}`);
    const { target, body } = await this.enqueue(origin, robots.crawlDelayMs, async () => {
      const res = await request(url, "manual");
      const location = res.headers.get("location");
      if (!res.ok && !location) throw new Error(`HTTP ${res.status} for ${url}`);
      return { target: location && new URL(location, url).href, body: await res.text() };
    });
    // Followed by hand, so that the target goes through the same checks.
    if (target) {
      if (redirects === 0) throw new Error(`Too many redirects: ${url}`);
      return this.get(target, origins, maxAgeHours, redirects - 1);
    }
    if (maxAgeHours > 0) {
      await mkdir(config.cacheDir, { recursive: true });
      await writeFile(file, body);
    }
    return body;
  }

  private robotsFor(origin: string): Promise<Robots> {
    let robots = this.robots.get(origin);
    if (!robots) {
      robots = this.enqueue(origin, 0, async () => {
        const res = await request(`${origin}/robots.txt`, "follow");
        if (res.ok) return parseRobots(await res.text(), PRODUCT);
        // No file: no restriction. Refused or broken: do not assume permission.
        if (res.status === 404 || res.status === 410) return parseRobots("", PRODUCT);
        throw new Error(`robots.txt unavailable (HTTP ${res.status}) for ${origin}`);
      });
      this.robots.set(origin, robots);
      robots.catch(() => this.robots.delete(origin)); // Asked again at the next try.
    }
    return robots;
  }

  private enqueue<T>(origin: string, crawlDelayMs: number, task: () => Promise<T>): Promise<T> {
    const run = async () => {
      const delay = Math.max(config.requestDelayMs, crawlDelayMs);
      const wait = (this.lastRequest.get(origin) ?? -Infinity) + delay - Date.now();
      if (wait > 0) await sleep(wait);
      try {
        return await task();
      } finally {
        this.lastRequest.set(origin, Date.now());
      }
    };
    const result = (this.queues.get(origin) ?? Promise.resolve()).then(run, run);
    this.queues.set(origin, result.catch(() => {}));
    return result;
  }
}
