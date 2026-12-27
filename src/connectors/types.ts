import { z } from "zod";
import type { Day } from "../domain/time";

const webUrl = z.url({ protocol: /^https?$/ });

/** "fr"/"nl": version in that language; the source does not say whether it is a dub. */
export const AUDIO = ["original", "fr", "nl", "silent", "unknown"] as const;
export const TAGS = ["preview", "event", "retrospective", "festival"] as const;

export const sourceFilmSchema = z.object({
  /** Stable identifier of the film within this cinema's website. */
  key: z.string().min(1),
  title: z.string().min(1),
  /** The same film's title in other languages, when the source lists several. */
  altTitles: z.array(z.string()).default([]),
  directors: z.array(z.string()).default([]),
  year: z.number().int().min(1880).max(2100).nullable().default(null),
  runtime: z.number().int().positive().nullable().default(null),
  url: webUrl.nullable().default(null),
});

export const screeningSchema = z.object({
  /** Stable identifier of the screening within this cinema's website. */
  ref: z.string().min(1),
  /** Usually one film; several for programmes of shorts and double bills. */
  films: z.array(sourceFilmSchema).min(1),
  startsAt: z.iso.datetime(),
  endsAt: z.iso.datetime().nullable().default(null),
  room: z.string().nullable().default(null),
  audio: z.enum(AUDIO).default("unknown"),
  audioLanguages: z.array(z.string()).default([]),
  /** null: not stated by the source. []: explicitly no subtitles. */
  subtitles: z.array(z.string()).nullable().default(null),
  versionRaw: z.string().nullable().default(null),
  format: z.string().nullable().default(null),
  tags: z.array(z.enum(TAGS)).default([]),
  /** Cycle or label exactly as the source states it. */
  label: z.string().nullable().default(null),
  passExceptions: z.array(z.enum(["cineville", "ugc_unlimited"])).default([]),
  bookingUrl: webUrl.nullable().default(null),
});

export type SourceFilm = z.infer<typeof sourceFilmSchema>;
export type SourceScreening = z.infer<typeof screeningSchema>;
export type SourceScreeningInput = z.input<typeof screeningSchema>;
export type SourceFilmInput = z.input<typeof sourceFilmSchema>;

export interface Http {
  /** Fetches a page politely. `maxAgeHours` allows a cached copy to be reused. */
  get(url: string, options?: { maxAgeHours?: number }): Promise<string>;
}

export interface Connector {
  cinemaId: string;
  /** The only origins this connector may contact: links found in pages are not trusted. */
  origins: string[];
  collect(days: Day[], http: Http): Promise<SourceScreeningInput[]>;
}

/** The page no longer looks the way the parser expects. */
export class MarkupError extends Error {}
