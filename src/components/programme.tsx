import { useTranslations } from "next-intl";
import { Fragment, useLayoutEffect, useRef } from "react";
import { clock, dayColour, missed, printed } from "@/filters";
import type { View } from "@/view";
import { Wordmark } from "./footer";
import { Mark } from "./mark";
import { Ticket } from "./ticket";
import { filmColours, titleOf, useDate } from "./ui";

/**
 * The week's rare screenings on a landscape A4, with four films on the back, to fold in four.
 * Only visible in print, but laid out before, to be measured.
 */
export function PrintedProgramme({ view, now }: { view: View; now: number }) {
  return (
    <div
      data-print
      className="invisible fixed top-0 right-full w-[297mm] bg-white text-dark [print-color-adjust:exact] *:h-[209mm] *:overflow-hidden print:visible print:static"
    >
      <Front view={view} />
      <Back view={view} now={now} />
    </div>
  );
}

function Front({ view }: { view: View }) {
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
    <div className="grid grid-cols-[1fr_3fr]">
      <div className="flex flex-col gap-4 p-5" style={{ background: dayColour(view.days[0]) }}>
        <Ticket day={view.days[0]} className="w-16 text-dark" plain />
        <Wordmark className="mt-auto" lines={["Movies in", "Brussels"]} width={358} size={62} />
        <p className="text-[15px] leading-snug font-semibold">
          {t("print.period", { from: long(view.days[0]), to: long(view.days.at(-1)!) })}
        </p>
      </div>
      {/* Wrapped rather than in CSS columns, which Safari ignores in print. */}
      <div ref={columns} className="flex h-[209mm] flex-col flex-wrap content-start gap-x-6 px-3 py-5 leading-[1.25] *:w-[calc((100%-3rem)/3)]">
        {view.days.map((d) => {
          const [first, ...others] = lines.filter((s) => s.day === d).map((s) => (
            <p key={s.id} className="flex gap-[.6em] py-[.1em]">
              <strong className="w-[3.1em] shrink-0 font-[850] font-stretch-[85%]">{clock(s.start)}</strong>
              <span>
                <strong>{s.title}</strong>, {s.cinema}
              </span>
            </p>
          ));
          return (
            <Fragment key={d}>
              <div className="not-first:mt-[1.2em]">
                <h2 className="mb-[.3em] px-[.5em] py-[.25em] font-display text-[1.35em] font-[850] first-letter:uppercase" style={{ background: dayColour(d) }}>
                  {date(d, { weekday: "long", day: "numeric" })}
                </h2>
                {first ?? <p>{t("print.none")}</p>}
              </div>
              {others}
            </Fragment>
          );
        })}
      </div>
    </div>
  );
}

/** A film on each panel; posters and texts alternate, and no fold crosses a poster. */
function Back({ view, now }: { view: View; now: number }) {
  const t = useTranslations();
  const date = useDate();
  const coming = view.showings.filter((s) => s.day !== view.days[0] || !missed(s, now));
  const chosen = printed(coming, view);
  if (chosen.length === 0) return null;
  return (
    <div className="grid break-before-page grid-cols-4">
      {chosen.map((s) => {
        const film = view.films[s.filmIds[0]];
        const cinema = view.cinemas.find((c) => c.id === s.cinemaId)!;
        const details = [film.directors.join(", "), film.year, film.runtime && t("minutes", { n: film.runtime })];
        return (
          <div key={s.id} className="flex min-h-0 min-w-0 flex-col bg-(--film) text-(--on-film) even:flex-col-reverse" style={filmColours(film)}>
            {/* eslint-disable-next-line @next/next/no-img-element -- TMDB already serves the right size */}
            <img src={film.poster!.replace("w500", "w780")} alt="" className="h-[53%] w-full object-cover" />
            <div className="flex h-[47%] flex-col items-start px-4.5 py-5 text-[13px]">
              <strong className="px-2.5 py-1.5 font-display text-[15px] leading-none font-extrabold text-dark first-letter:uppercase" style={{ background: dayColour(s.day) }}>
                {date(s.day, { weekday: "long", day: "numeric" })}
              </strong>
              <strong
                className={`mt-3.5 line-clamp-3 font-display leading-[1.02] font-[850] font-stretch-[88%] wrap-break-word ${film.title.length < 12 ? "text-[40px]" : "text-[30px]"}`}
              >
                {film.title}
              </strong>
              <p className="mt-2 line-clamp-2 leading-4 font-semibold">{details.filter(Boolean).join(", ")}</p>
              <p className="mt-3 line-clamp-6 leading-[1.42]">{film.synopsis}</p>
              <p className="mt-auto flex w-full items-center justify-between gap-2">
                <strong className="text-[34px] leading-none font-[850] font-stretch-[80%]">{clock(s.start)}</strong>
                <strong className="flex items-center gap-2 font-display text-[17px] leading-[1.1] font-[850] font-stretch-[80%]">
                  <Mark cinemaId={cinema.id} className="size-6.5" />
                  {cinema.name}
                </strong>
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
