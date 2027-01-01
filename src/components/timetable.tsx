import { useTranslations } from "next-intl";
import { useState } from "react";
import { byCinema, byFilm as listByFilm, clock, grouped, isOnlyOne, lanes, missed, titleOf } from "@/filters";
import type { CinemaView, FilmView, ShowingView, View } from "@/view";
import { FinCard } from "./fin";
import { Mark } from "./mark";
import { Title } from "./title";
import { filmColours, Passes, Poster, useDescribe } from "./ui";

interface Props {
  view: View;
  day: string;
  cinemas: CinemaView[];
  showings: ShowingView[];
  /** Minutes since midnight, or null when another day is displayed. */
  now: number | null;
  onSelect: (filmId: string) => void;
  byFilm: boolean;
  onByFilm: (byFilm: boolean) => void;
}

/** Short films get a block of one hour, to stay readable. */
const SHORTEST = 60;
/** At least six hours, so that a single screening does not fill the row. */
const SPAN = 360;
/** The narrowest the hours can be, in pixels: the window minus the names, or a horizontal scroll. */
const NARROWEST = 1160;

/** Cinemas or films as rows, hours as columns, blocks as long as the film, from the day's first screening to its last. */
export function Timetable({ view, day, cinemas, showings, now, onSelect, byFilm, onByFilm }: Props) {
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
  const nameOf = new Map(cinemas.map((c) => [c.id, c.name]));
  const rows = byFilm
    ? listByFilm(showings, view.films, now).map(({ title, film, showings: own }) => ({
        name: title,
        head: <FilmName title={title} film={film} onSelect={onSelect} />,
        // The same film in two rooms at once.
        own: grouped(own, (s) => `${s.cinemaId} ${s.start}`).map(([s]) => s),
        none: "",
      }))
    : cinemas.map((c) => ({
        name: c.name,
        head: <CinemaName cinema={c} partial={c.days[day].partial} />,
        own: showings.filter((s) => s.cinemaId === c.id),
        none: c.days[day].status === "screenings" ? t("noMatch") : t(`status.${c.days[day].status}`),
      }));
  const laneHeight = byFilm ? 48 : 64;
  return (
    <div className="overflow-x-auto px-6 pt-2.5">
      <div style={{ minWidth: NARROWEST + 176 }}>
        <div className="grid h-7 grid-cols-[176px_minmax(0,1fr)] text-sm font-semibold">
          <Switch labels={[t("list.cinemas"), t("list.films")]} byFilm={byFilm} onByFilm={onByFilm} className="sticky -left-[7px] z-10 -mt-1.5 bg-bg" />
          <div aria-hidden className="relative">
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
        </div>
        {rows.map(({ name, head, own: showingsInRow, none }) => {
          const own = blocks(showingsInRow);
          const lane = lanes(own.map((s) => ({ start: s.start, end: s.blockEnd })));
          return (
            <section
              key={own[0]?.id ?? name}
              aria-label={name}
              className={`grid grid-cols-[176px_minmax(0,1fr)] ${byFilm ? "border-t border-mute/30" : "dotted-top"}`}
            >
              <div className="sticky left-0 z-10 bg-bg py-2.5 pr-2">{head}</div>
              <div className="relative" style={{ minHeight: (Math.max(-1, ...lane) + 1) * laneHeight + 10 }}>
                {own.length === 0 && <p className="relative p-3 text-[15px] text-mute">{none}</p>}
                {own.map((s, i) => {
                  const film = view.films[s.filmIds[0]];
                  const title = titleOf(s, view.films);
                  const cinema = nameOf.get(s.cinemaId)!;
                  const past = now !== null && missed(s, now);
                  const rare = s.release === "rare";
                  const length = share(s.blockEnd - s.start);
                  const look = past
                    ? "text-mute shadow-[inset_0_0_0_1.5px_var(--line)]"
                    : rare && isOnlyOne(s, view)
                      ? "bg-accent text-dark"
                      : `bg-panel ${rare ? "shadow-[inset_0_-4px_var(--accent)]" : ""}`;
                  return (
                    <button
                      key={s.id}
                      title={`${clock(s.start)} ${byFilm ? cinema : title}\n${describe(s)}`}
                      onMouseEnter={() => setPointed(film.id)}
                      onMouseLeave={() => setPointed(null)}
                      onClick={() => onSelect(film.id)}
                      className={`absolute flex flex-col items-stretch overflow-hidden px-2 py-[3px] text-left transition-opacity focus-visible:z-10 ${!byFilm && pointed && !s.filmIds.includes(pointed) ? "opacity-25" : ""} ${look}`}
                      style={{ left: x(s.start), width: `calc(${length * 100}% - 4px)`, top: lane[i] * laneHeight + 8, height: laneHeight - 6 }}
                    >
                      <span className="flex justify-between text-[13px] leading-[17px]">
                        <strong>{clock(s.start)}</strong>
                        {s.endKnown && length * NARROWEST > 88 && <span>{clock(s.end)}</span>}
                      </span>
                      <span className={`leading-[17px] font-semibold ${byFilm ? "truncate text-sm" : "line-clamp-2 text-[15px] hyphens-auto"}`}>
                        {byFilm ? cinema : title}
                      </span>
                      <span className="sr-only">{[describe(s), rare && t("rare")].filter(Boolean).join(", ")}</span>
                    </button>
                  );
                })}
                {nowVisible && (
                  <span
                    aria-hidden
                    className={`pointer-events-none absolute bottom-0 w-1 -translate-x-1/2 bg-accent ${byFilm ? "-top-px" : "-top-3"}`}
                    style={{ left: x(now) }}
                  />
                )}
              </div>
            </section>
          );
        })}
        {byFilm && (
          <>
            {rows.length === 0 && <p className="border-t border-mute/30 py-3 text-[15px] text-mute">{t("dayOver")}</p>}
            <Failing cinemas={cinemas} />
            <Notes cinemas={cinemas} day={day} />
          </>
        )}
      </div>
    </div>
  );
}

/** The passes, and whether its programme can be trusted. */
function CinemaName({ cinema, partial }: { cinema: CinemaView; partial: boolean }) {
  const t = useTranslations();
  return (
    <div className="grid gap-1.5">
      <h2 className="flex items-center gap-2.5 leading-[1.15] font-bold">
        <Mark cinemaId={cinema.id} className="size-7" />
        <a href={cinema.website} target="_blank" rel="noreferrer" className="underline-offset-3 hover:underline hover:decoration-accent hover:decoration-4">
          {cinema.name}
        </a>
      </h2>
      <Passes cinema={cinema} />
      {(cinema.failing || partial) && (
        <p className="text-[13px] leading-4">
          {cinema.failing && <strong className="block">{t("failing")}</strong>}
          {partial && <span className="text-mute">{t("partial")}</span>}
        </p>
      )}
    </div>
  );
}

function FilmName({ title, film, onSelect }: { title: string; film: FilmView; onSelect: (filmId: string) => void }) {
  return (
    <>
      <h2 className="text-[15px] leading-[18px] font-bold">
        <button
          onClick={() => onSelect(film.id)}
          className="text-left wrap-break-word underline-offset-3 hover:underline hover:decoration-accent hover:decoration-4"
        >
          {title}
        </button>
      </h2>
      {title === film.title && <p className="mt-0.5 text-[13px] leading-[17px] text-mute">{[film.directors[0], film.year].filter(Boolean).join(", ")}</p>}
    </>
  );
}

/** Cinemas or hours, or films. */
function Switch(props: { labels: [string, string]; byFilm: boolean; onByFilm: (byFilm: boolean) => void; className: string }) {
  const { labels, byFilm, onByFilm, className } = props;
  return (
    <div role="group" aria-label={useTranslations("list")("label")} className={`-ml-[7px] flex font-semibold ${className}`}>
      {labels.map((label, i) => {
        const on = byFilm === (i === 1);
        return (
          <button key={label} aria-pressed={on} onClick={() => onByFilm(i === 1)} className="flex items-center max-lg:h-11">
            <span className={`px-[7px] leading-7 ${on ? "bg-accent text-dark" : ""}`}>{label}</span>
          </button>
        );
      })}
    </div>
  );
}

function Failing({ cinemas }: { cinemas: CinemaView[] }) {
  const t = useTranslations();
  const failing = cinemas.filter((c) => c.failing).map((c) => c.name);
  if (failing.length === 0) return null;
  return (
    <p className="py-3 text-sm max-lg:px-4">
      <strong>{t("failing")}</strong> {failing.join(", ")}
    </p>
  );
}

/** The cinemas without a complete programme that day. */
function Notes({ cinemas, day }: { cinemas: CinemaView[]; day: string }) {
  const t = useTranslations();
  const notes = cinemas.filter((c) => c.days[day].status !== "screenings" || c.days[day].partial);
  if (notes.length === 0) return null;
  return (
    <ul className="grid gap-2 border-mute/30 pt-4 text-sm text-mute not-first:border-t max-lg:px-4">
      {notes.map((c) => (
        <li key={c.id}>
          <strong className="text-ink">{c.name}</strong>{" "}
          {t(c.days[day].partial ? "partial" : (`status.${c.days[day].status}` as "status.none"))}
        </li>
      ))}
    </ul>
  );
}

/** The same screenings by start time or by film, for narrow screens. Past ones are left out. */
export function List({ view, day, cinemas, showings, now, onSelect, byFilm, onByFilm, onNextDay }: Props & { onNextDay: () => void }) {
  const t = useTranslations();
  const upcoming = showings.filter((s) => now === null || !missed(s, now)).toSorted((a, b) => a.start - b.start);
  const next = view.days[view.days.indexOf(day) + 1];
  const rows = { view, cinemas, showings: upcoming, onSelect };
  return (
    <>
      {upcoming.length > 0 && (
        <Switch labels={[t("list.byTime"), t("list.byFilm")]} byFilm={byFilm} onByFilm={onByFilm} className="-mt-2 gap-1.5 px-4 text-[15px]" />
      )}
      <Failing cinemas={cinemas} />
      <ul>{byFilm ? <ByFilm {...rows} /> : <ByTime {...rows} />}</ul>
      {next && showings.length > 0 && <FinCard over={upcoming.length === 0} next={next} onNext={onNextDay} />}
      <Notes cinemas={cinemas} day={day} />
    </>
  );
}

type Rows = Pick<Props, "view" | "cinemas" | "showings" | "onSelect">;

/** On the film's colour when rare, with its poster. */
const row = (rare: boolean) =>
  `flex w-full text-left focus-visible:-outline-offset-3 ${rare ? "bg-(--film) text-(--on-film) focus-visible:outline-current" : ""}`;
const thumbnail = "min-h-[76px] w-[51px]";

function ByTime({ view, cinemas, showings, onSelect }: Rows) {
  const t = useTranslations();
  const describe = useDescribe();
  return showings.map((s) => {
    const film = view.films[s.filmIds[0]];
    const cinema = cinemas.find((c) => c.id === s.cinemaId)!;
    const rare = s.release === "rare";
    const passes = <Passes cinema={cinema} exceptions={s.passExceptions} />;
    const title = titleOf(s, view.films);
    const size = "text-[17px] leading-[22px]";
    return (
      <li key={s.id} className="border-t border-mute/30">
        <button onClick={() => onSelect(film.id)} className={row(rare)} style={filmColours(film)}>
          <span className="grid w-[74px] shrink-0 content-start gap-[7px] py-[9px] pl-4">
            <strong className={size}>{clock(s.start)}</strong>
            {rare && passes}
          </span>
          <span className="flex min-w-0 flex-1 flex-col justify-between gap-[3px] py-[9px] pr-3">
            {rare ? <Title film={film} text={title} height={34} area={6500} size={size} on="film" /> : <span className={`font-semibold ${size}`}>{title}</span>}
            <span className="text-sm leading-[19px] font-medium">
              <Mark cinemaId={cinema.id} className="mr-1.5 inline size-4.5 align-[-4px]" />
              {cinema.name}, {describe(s)}
            </span>
            {rare && <span className="sr-only">{t("rare")}</span>}
          </span>
          {rare ? <Poster src={film.thumbnail} className={thumbnail} /> : <span className="py-2.5 pr-4">{passes}</span>}
        </button>
      </li>
    );
  });
}

/** Each film once, with its times in each cinema. */
function ByFilm({ view, cinemas, showings, onSelect }: Rows) {
  const t = useTranslations();
  return listByFilm(showings, view.films, null).map(({ title, film, showings: own }) => {
    const rare = own.some((s) => s.release === "rare");
    const details = [film.directors[0], film.year, film.runtime && t("minutes", { n: film.runtime })];
    return (
      <li key={own[0].id} className="border-t border-mute/30">
        <button onClick={() => onSelect(film.id)} className={row(rare)} style={filmColours(film)}>
          <span className={`grid min-w-0 flex-1 content-start gap-[3px] py-[9px] pl-4 ${rare && film.thumbnail ? "pr-3" : "pr-4"}`}>
            <span className="text-[17px] leading-[22px] font-semibold">{title}</span>
            {title === film.title && (
              <span className={`mb-[3px] text-[13px] leading-[17px] ${rare ? "" : "text-mute"}`}>{details.filter(Boolean).join(", ")}</span>
            )}
            {cinemas.flatMap((c) =>
              byCinema(own.filter((s) => s.cinemaId === c.id)).map((times) => (
                <span key={times[0].id} className="flex items-start gap-[7px] text-[15px] leading-[22px]">
                  <Mark cinemaId={c.id} className="mt-0.5 size-4.5" />
                  <span className="min-w-0 flex-1">
                    {c.name} <strong className="ml-1 [word-spacing:5px]">{[...new Set(times.map((s) => clock(s.start)))].join(" ")}</strong>
                  </span>
                  <span className="pt-px">
                    <Passes cinema={c} exceptions={times[0].passExceptions} />
                  </span>
                </span>
              )),
            )}
            {rare && <span className="sr-only">{t("rare")}</span>}
          </span>
          {rare && <Poster src={film.thumbnail} className={thumbnail} />}
        </button>
      </li>
    );
  });
}
