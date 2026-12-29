import { useTranslations } from "next-intl";
import { useState } from "react";
import { clock, lanes, missed } from "@/filters";
import type { CinemaView, ShowingView, View } from "@/view";
import { FinCard } from "./fin";
import { Mark } from "./mark";
import { Title } from "./title";
import { filmColours, Passes, Poster, titleOf, useDescribe } from "./ui";

interface Props {
  view: View;
  day: string;
  cinemas: CinemaView[];
  showings: ShowingView[];
  /** Minutes since midnight, or null when another day is displayed. */
  now: number | null;
  onSelect: (filmId: string) => void;
}

const LANE = 70;
/** Short films get a block of one hour, to stay readable. */
const SHORTEST = 60;
/** At least six hours, so that a single screening does not fill the row. */
const SPAN = 360;
/** The narrowest the hours can be, in pixels: the window minus the names, or a horizontal scroll. */
const NARROWEST = 1160;

/** Cinemas as rows, hours as columns, blocks as long as the film, from the day's first screening to its last. */
export function Timetable({ view, day, cinemas, showings, now, onSelect }: Props) {
  /** The film under the mouse: its other screenings stay, the rest fades. */
  const [pointed, setPointed] = useState<string | null>(null);
  const t = useTranslations();
  const describe = useDescribe();
  // All the day's screenings: the hours must not move with the filters.
  const blocks = (list: ShowingView[]) => list.map((s) => ({ ...s, blockEnd: Math.max(s.end, s.start + SHORTEST) }));
  const whole = blocks(view.showings.filter((s) => s.day === day));
  const first = whole.length ? Math.min(...whole.map((s) => s.start)) : 14 * 60;
  const from = first - 8;
  const to = Math.max(...whole.map((s) => s.blockEnd), first + SPAN) + 2;
  const share = (minutes: number) => minutes / (to - from);
  const x = (minutes: number) => `${share(minutes - from) * 100}%`;
  const nowVisible = now !== null && now >= from && now <= to;
  const hours = Array.from({ length: 30 }, (_, h) => h).filter(
    (h) => h * 60 > from + 15 && h * 60 < to - 15 && !(nowVisible && Math.abs(h * 60 - now) < 45),
  );
  return (
    <div className="overflow-x-auto px-6 pt-2.5">
      <div style={{ minWidth: NARROWEST + 176 }}>
        <div aria-hidden className="relative ml-[176px] h-7 text-sm font-semibold">
          {hours.map((h) => (
            <span key={h} className="absolute -translate-x-1/2" style={{ left: x(h * 60) }}>
              {h % 24}h
            </span>
          ))}
          {nowVisible && (
            <strong className="absolute bg-accent px-2 text-dark" style={{ left: x(now), translate: `-${share(now - from) * 100}%` }}>
              {clock(now)}
            </strong>
          )}
        </div>
        {cinemas.map((c) => {
          const own = blocks(showings.filter((s) => s.cinemaId === c.id));
          const lane = lanes(own.map((s) => ({ start: s.start, end: s.blockEnd })));
          const { status, partial } = c.days[day];
          return (
            <section key={c.id} aria-label={c.name} className="dotted-top grid grid-cols-[176px_minmax(0,1fr)]">
              <div className="sticky left-0 z-10 grid content-start gap-1.5 bg-bg py-2.5 pr-2">
                <h2 className="flex items-center gap-2.5 font-display text-[17px] leading-[1.1] font-[850] font-stretch-[88%]">
                  <Mark cinemaId={c.id} className="size-7" />
                  <a href={c.website} target="_blank" rel="noreferrer" className="underline-offset-3 hover:underline hover:decoration-accent hover:decoration-4">
                    {c.name}
                  </a>
                </h2>
                <Passes cinema={c} />
                {(c.failing || partial) && (
                  <p className="text-[13px] leading-4">
                    {c.failing && <strong className="block">{t("failing")}</strong>}
                    {partial && <span className="text-mute">{t("partial")}</span>}
                  </p>
                )}
              </div>
              <div className="relative" style={{ minHeight: (Math.max(-1, ...lane) + 1) * LANE + 10 }}>
                {own.length === 0 && (
                  <p className="relative p-3 text-[15px] text-mute">{status === "screenings" ? t("noMatch") : t(`status.${status}`)}</p>
                )}
                {own.map((s, i) => {
                  const film = view.films[s.filmIds[0]];
                  const title = titleOf(s, view.films);
                  const past = now !== null && missed(s, now);
                  const rare = s.release === "rare";
                  const length = share(s.blockEnd - s.start);
                  const look = past
                    ? "border-[color-mix(in_srgb,var(--ink)_35%,var(--panel))] bg-[color-mix(in_srgb,var(--ink)_9%,var(--panel))]"
                    : rare
                      ? "border-(--film) bg-(--film) text-(--on-film)"
                      : "border-(--film) bg-[color-mix(in_srgb,var(--film)_var(--tint),var(--bg))]";
                  return (
                    <button
                      key={s.id}
                      title={`${clock(s.start)} ${title}\n${describe(s)}`}
                      onMouseEnter={() => setPointed(film.id)}
                      onMouseLeave={() => setPointed(null)}
                      onClick={() => onSelect(film.id)}
                      className={`absolute flex h-16 flex-col items-stretch overflow-hidden border-t-8 px-[7px] pt-[3px] text-left transition-opacity focus-visible:z-10 ${pointed && !s.filmIds.includes(pointed) ? "opacity-25" : ""} ${look}`}
                      style={{ ...filmColours(film), left: x(s.start), width: `calc(${length * 100}% - 4px)`, top: lane[i] * LANE + 8 }}
                    >
                      <span className="flex justify-between text-[13px] leading-4">
                        <strong>{clock(s.start)}</strong>
                        {s.endKnown && length * NARROWEST > 88 && <span className="font-medium">{clock(s.end)}</span>}
                      </span>
                      <span className={`block pt-px ${past ? "opacity-70" : ""}`}>
                        <Title
                          film={film}
                          text={title}
                          width={length * NARROWEST - 18}
                          height={31}
                          area={2500}
                          max={23}
                          min={16}
                          on={rare && !past ? "film" : "page"}
                        />
                      </span>
                      <span className="sr-only">{[describe(s), rare && t("rare")].filter(Boolean).join(", ")}</span>
                    </button>
                  );
                })}
                {nowVisible && (
                  <span aria-hidden className="pointer-events-none absolute -top-3 bottom-0 w-1 -translate-x-1/2 bg-accent" style={{ left: x(now) }} />
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

/** The same screenings by start time, for narrow screens. Past ones are left out. */
export function List({ view, day, cinemas, showings, now, onSelect, onNextDay }: Props & { onNextDay: () => void }) {
  const t = useTranslations();
  const describe = useDescribe();
  const cinemaOf = new Map(cinemas.map((c) => [c.id, c]));
  const upcoming = showings.filter((s) => now === null || !missed(s, now)).toSorted((a, b) => a.start - b.start);
  const failing = cinemas.filter((c) => c.failing).map((c) => c.name);
  const next = view.days[view.days.indexOf(day) + 1];
  const notes = cinemas.filter((c) => c.days[day].status !== "screenings" || c.days[day].partial);
  return (
    <>
      {failing.length > 0 && (
        <p className="px-4 pb-3 text-sm">
          <strong>{t("failing")}</strong> {failing.join(", ")}
        </p>
      )}
      <ul>
        {upcoming.map((s) => {
          const film = view.films[s.filmIds[0]];
          const cinema = cinemaOf.get(s.cinemaId)!;
          const rare = s.release === "rare";
          return (
            <li key={s.id} className="border-t-3 border-ink">
              <button
                onClick={() => onSelect(film.id)}
                className={`flex w-full text-left focus-visible:-outline-offset-3 ${rare ? "bg-(--film) text-(--on-film) focus-visible:outline-current" : ""}`}
                style={filmColours(film)}
              >
                <span className="grid w-22 shrink-0 content-start gap-2 py-3 pl-4">
                  <strong className="text-2xl leading-none font-[850] font-stretch-[78%]">{clock(s.start)}</strong>
                  <Passes cinema={cinema} exceptions={s.passExceptions} />
                </span>
                <span className="flex min-w-0 flex-1 flex-col justify-between gap-1.5 py-3 pr-3">
                  <Title
                    film={film}
                    text={titleOf(s, view.films)}
                    height={rare ? 48 : 27}
                    area={rare ? 6500 : 3200}
                    max={rare ? 32 : 24}
                    min={18}
                    on={rare ? "film" : "page"}
                  />
                  <span className="text-sm leading-[19px] font-medium">
                    <Mark cinemaId={cinema.id} className="mr-1.5 inline size-4.5 align-[-4px]" />
                    {cinema.name}
                    {rare ? <br /> : ", "}
                    {describe(s)}
                  </span>
                  {rare && <span className="sr-only">{t("rare")}</span>}
                </span>
                {rare && <Poster src={film.thumbnail} className="min-h-[118px] w-20" />}
              </button>
            </li>
          );
        })}
      </ul>
      {next && showings.length > 0 && <FinCard over={upcoming.length === 0} next={next} onNext={onNextDay} />}
      {notes.length > 0 && (
        <ul className="grid gap-2 border-ink px-4 pt-4 not-first:border-t-3 text-sm text-mute">
          {notes.map((c) => (
            <li key={c.id}>
              <strong className="text-ink">{c.name}</strong>{" "}
              {t(c.days[day].partial ? "partial" : (`status.${c.days[day].status}` as "status.none"))}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
