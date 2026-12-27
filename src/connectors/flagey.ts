import { toUtc, type Day } from "../domain/time";
import { people } from "./html";
import { MarkupError, type Connector, type SourceScreeningInput } from "./types";

const SHOP = "https://ticketshop.ticketmatic.com/flagey/shop";
/** Cineflagey's screen; the other rooms host concerts. */
const ROOM = "Studio 5";
const STRING = String.raw`"((?:[^"\\]|\\.)*)"`;
const EVENT = new RegExp(
  `"code":"(\\d+)","name":${STRING},"description":${STRING},"subtitle":${STRING},"location":${STRING},"start":"(\\d{4}-\\d{2}-\\d{2})T(\\d{2}):(\\d{2})`,
  "g",
);

/** The ticket shop embeds its events as JSON. It gives no version, and its end times are placeholders. */
export function parseFlagey(html: string, days: Day[]): SourceScreeningInput[] {
  const wanted = new Set(days);
  const events = [...html.matchAll(EVENT)];
  if (events.length === 0) throw new MarkupError("Flagey: no event found in the ticket shop");
  const screenings = events.flatMap(([, code, ...fields]): SourceScreeningInput[] => {
    const [name, description, subtitle, location] = fields.slice(0, 4).map((s) => JSON.parse(`"${s}"`) as string);
    const [day, hour, minute] = fields.slice(4);
    if (location !== ROOM || !wanted.has(day)) return [];
    // Children's screenings put the version where the others name the director.
    const isVersion = /junior|dialogue/i.test(subtitle);
    return [
      {
        ref: code,
        films: [{ key: `${name}|${subtitle}`, title: name, directors: isVersion ? [] : people(subtitle) }],
        startsAt: toUtc(day, Number(hour), Number(minute)),
        room: ROOM,
        audio: isVersion && /sans dialogue/i.test(subtitle) ? "silent" : "unknown",
        versionRaw: isVersion ? subtitle : null,
        label: description || null,
        bookingUrl: `${SHOP}/event/${code}`,
      },
    ];
  });
  return [...new Map(screenings.map((s) => [s.ref, s])).values()];
}

export const flagey: Connector = {
  cinemaId: "flagey",
  origins: ["https://ticketshop.ticketmatic.com"],
  collect: async (days, http) => parseFlagey(await http.get(`${SHOP}?l=fr`), days),
};
