import type { AUDIO } from "./types";

export interface Version {
  audio: (typeof AUDIO)[number];
  audioLanguages: string[];
  subtitles: string[] | null;
}

const languages = (text: string): string[] =>
  [...text.toUpperCase().matchAll(/BIL|[A-Z]{2}/g)].flatMap(([code]) =>
    code === "BIL" ? ["fr", "nl"] : [code.toLowerCase()],
  );

/**
 * Reads the compact version codes used by UGC and Palace:
 * VF, VFR, VFstNL, VFnst, VOstBIL, "VO FR/NL ST FR/NL", VNL...
 */
export function parseVersion(raw: string): Version {
  const text = raw.trim();
  const match = /^(VOF|VO|VFR|VF|VNL|VN|NV)\s*(.*)$/i.exec(text);
  if (!match) return { audio: "unknown", audioLanguages: [], subtitles: null };
  const code = match[1].toUpperCase();
  const rest = match[2];
  const noSubtitles = /^nst$/i.test(rest);
  const [spoken, subtitled] = noSubtitles ? ["", undefined] : rest.split(/st\.?\s*/i);
  const audio =
    code === "VO" || code === "VOF" ? "original" : code === "VF" || code === "VFR" ? "fr_audio" : "nl_audio";
  const audioLanguages =
    audio === "nl_audio" ? ["nl"] : code === "VO" ? languages(spoken) : ["fr"];
  return {
    audio,
    audioLanguages,
    subtitles: noSubtitles ? [] : subtitled === undefined ? null : languages(subtitled),
  };
}
