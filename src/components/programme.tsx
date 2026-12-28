import { useTranslations } from "next-intl";
import { useLayoutEffect, useRef } from "react";
import { clock, dayColour } from "@/filters";
import type { View } from "@/view";
import { Wordmark } from "./footer";
import { Ticket, titleOf, useDate } from "./ui";

/** The week's rare screenings on one landscape A4, to fold in four. Only visible in print, but laid out before, to be measured. */
export function PrintedProgramme({ view }: { view: View }) {
  const t = useTranslations();
  const date = useDate();
  const rare = view.showings.filter((s) => s.release === "rare");
  const lines = rare.map((s) => ({ ...s, title: titleOf(s, view.films), cinema: view.cinemas.find((c) => c.id === s.cinemaId)!.name }));
  const columns = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    // Smaller letters for a busier week, until the last day fits in the third column.
    const { style } = columns.current!;
    for (let size = 12; size >= 4; size -= 0.25) {
      style.fontSize = `${size}px`;
      if (columns.current!.scrollWidth <= columns.current!.clientWidth) break;
    }
  });
  const long = (day: string) => date(day, { day: "numeric", month: "long" });
  return (
    <div className="invisible fixed top-0 right-full grid h-[209mm] w-[297mm] grid-cols-[1fr_3fr] overflow-hidden bg-white text-dark [print-color-adjust:exact] print:visible print:static">
      <div className="flex flex-col gap-4 p-5" style={{ background: dayColour(view.days[0]) }}>
        <Ticket day={view.days[0]} className="w-16 text-dark" plain />
        <Wordmark className="mt-auto" lines={["Movies in", "Brussels"]} width={358} size={62} />
        <p className="text-[15px] leading-snug font-semibold">
          {t("print.period", { from: long(view.days[0]), to: long(view.days.at(-1)!) })}
        </p>
      </div>
      <div ref={columns} className="h-[209mm] columns-3 gap-6 px-4 py-5 leading-[1.25] [column-fill:auto]">
        {view.days.map((d) => (
          <section key={d} className="mb-[1.2em]">
            <h2 className="mb-[.3em] break-after-avoid px-[.5em] py-[.25em] font-display text-[1.35em] font-[850] first-letter:uppercase" style={{ background: dayColour(d) }}>
              {date(d, { weekday: "long", day: "numeric" })}
            </h2>
            {lines.every((s) => s.day !== d) && <p>{t("print.none")}</p>}
            {lines.filter((s) => s.day === d).map((s) => (
              <p key={s.id} className="flex break-inside-avoid gap-[.6em] py-[.1em]">
                <strong className="w-[3.1em] shrink-0 font-[850] font-stretch-[85%]">{clock(s.start)}</strong>
                <span>
                  <strong>{s.title}</strong>, {s.cinema}
                </span>
              </p>
            ))}
          </section>
        ))}
      </div>
    </div>
  );
}
