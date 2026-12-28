import { cinemas } from "@/cinemas";
import { config } from "@/config";
import { dayRange, today } from "@/domain/time";
import { dayColour } from "@/filters";

/** Blank tickets where the screenings will be: start and length, in % of the row. */
const TICKETS = [[2, 14], [20, 17], [44, 15], [66, 18]];

export default function Loading() {
  return (
    <div aria-hidden>
      <div className="flex h-11">
        {dayRange(today(), config.windowDays).map((d) => (
          <div key={d} className="flex-1 first:grow-[2.4]" style={{ background: dayColour(d) }} />
        ))}
      </div>
      <div className="mt-28 px-4 lg:mt-16 lg:px-6">
        {cinemas.map((c, i) => (
          <div key={c.id} className="relative h-21 border-t-3 border-ink">
            {TICKETS.map(([start, length]) => (
              <div
                key={start}
                className="ticket absolute top-2.5 h-15.5 bg-panel max-lg:not-first:hidden max-lg:inset-x-0! max-lg:w-full!"
                style={{ left: `${start + ((i * 7) % 15)}%`, width: `${length}%` }}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
