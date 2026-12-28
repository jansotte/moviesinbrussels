const PREFIX = /^(?:expat cinema|avant[- ]premi[eè]re|preview|cin[eé][- ]club|cin[eé][- ]concert)\s*:\s*/i;
const SUFFIX = /\s*(?:[-–(]\s*)(?:vfr|vf|vo|vof|vnl|vn|nl|fr|en|en subt?\.?|engl?(?:ish)? subt\w*|vo ?st ?\w*|2d|3d|4k|version restaur[eé]e|restored)\)?\s*$/i;

/** Galeries sometimes types the version in front of the title: "VF Billie", "st FR/NL Dune". */
const VERSION = /^(?:(?:VF|VO)[A-Z]{0,2}|(?:VO[A-Z]{0,2} )?st [A-Z]{2}(?:\/[A-Z]{2})*) (?=\S)/;

/** Removes what a cinema adds around a film's title, not part of the title itself. */
export function cleanTitle(title: string): string {
  let t = title.replace(/\s+/g, " ").trim();
  for (let previous = ""; previous !== t; ) {
    previous = t;
    t = t.replace(PREFIX, "").replace(VERSION, "").replace(SUFFIX, "").trim();
  }
  return t || title.trim();
}

const fold = (s: string) =>
  s
    .replace(/œ/gi, "oe")
    .replace(/æ/gi, "ae")
    .replace(/ø/gi, "o")
    .replace(/ł/gi, "l")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

export const normaliseTitle = (title: string): string => fold(cleanTitle(title)) || title.trim().toLowerCase();

/**
 * "Park Chan-Wook" and "Chan-wook Park" are the same person, and so is a full name found
 * inside a longer one: Le Stockel runs several directors together without separators.
 */
function samePerson(a: string, b: string): boolean {
  const words = (name: string) => fold(name).replaceAll("y", "i").split(" "); // Andrey, Andrei
  const [short, long] = [words(a), words(b)].sort((x, y) => x.length - y.length);
  return short.every((word) => long.includes(word)) && (short.length > 1 || long.length === 1);
}

export function sharesDirector(a: string[], b: string[]): boolean {
  return a.some((x) => b.some((y) => samePerson(x, y)));
}

/** 1 for identical titles, lower as they diverge (Dice coefficient on letter pairs). */
export function titleSimilarity(a: string, b: string): number {
  const [x, y] = [normaliseTitle(a), normaliseTitle(b)];
  if (x === y) return 1;
  const pairs = (s: string) => Array.from({ length: Math.max(0, s.length - 1) }, (_, i) => s.slice(i, i + 2));
  const [p, q] = [pairs(x), pairs(y)];
  if (p.length + q.length === 0) return 0;
  const left = [...q];
  const common = p.filter((pair) => {
    const i = left.indexOf(pair);
    if (i >= 0) left.splice(i, 1);
    return i >= 0;
  }).length;
  return (2 * common) / (p.length + q.length);
}
