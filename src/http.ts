import { createHash } from "node:crypto";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { config } from "./config";
import type { Http } from "./connectors/types";
import { parseRobots, type Robots } from "./robots";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * The only way connectors reach the network: checks robots.txt first, sends one
 * request at a time per host with a delay, and never disables TLS verification.
 */
export class PoliteHttp implements Http {
  private queues = new Map<string, Promise<unknown>>();
  private robots = new Map<string, Promise<Robots>>();
  private lastRequest = new Map<string, number>();

  constructor(private options = { delayMs: config.requestDelayMs, cacheDir: config.cacheDir }) {}

  async get(url: string, { maxAgeHours = 0 }: { maxAgeHours?: number } = {}): Promise<string> {
    const file = join(this.options.cacheDir, createHash("sha256").update(url).digest("hex") + ".html");
    if (maxAgeHours > 0) {
      const age = await stat(file).then((s) => Date.now() - s.mtimeMs, () => Infinity);
      if (age < maxAgeHours * 36e5) return readFile(file, "utf8");
    }
    const { origin, pathname, search } = new URL(url);
    const robots = await this.robotsFor(origin);
    if (!robots.allows(pathname + search)) throw new Error(`Disallowed by robots.txt: ${url}`);
    const body = await this.enqueue(origin, robots.crawlDelayMs, async () => {
      const res = await this.request(url);
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      return res.text();
    });
    await mkdir(this.options.cacheDir, { recursive: true });
    await writeFile(file, body);
    return body;
  }

  private request(url: string) {
    return fetch(url, { headers: { "User-Agent": config.userAgent }, signal: AbortSignal.timeout(20_000) });
  }

  private robotsFor(origin: string): Promise<Robots> {
    let robots = this.robots.get(origin);
    if (!robots) {
      robots = this.enqueue(origin, 0, async () => {
        const res = await this.request(`${origin}/robots.txt`);
        if (res.ok) return parseRobots(await res.text(), config.userAgent);
        // No file: no restriction. Refused or broken: do not assume permission.
        if (res.status === 404 || res.status === 410) return parseRobots("", config.userAgent);
        throw new Error(`robots.txt unavailable (HTTP ${res.status}) for ${origin}`);
      });
      this.robots.set(origin, robots);
    }
    return robots;
  }

  private enqueue<T>(origin: string, crawlDelayMs: number, task: () => Promise<T>): Promise<T> {
    const run = async () => {
      const delay = Math.max(this.options.delayMs, crawlDelayMs);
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
