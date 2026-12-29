import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, type CSSProperties } from "react";
import { clock, dayColour, missed } from "@/filters";
import type { FilmInfo } from "@/db/schema";
import type { ShowingView, View } from "@/view";
import { Empty } from "./empty";
import { Mark } from "./mark";
import { Title } from "./title";
import { filmColours, Passes, Poster, REGION, STAR, useDate, useDescribe } from "./ui";

interface Props {
  view: View;
  filmId: string;
  now: number;
  /** Whether the active filters let a screening through. */
  shows: (s: ShowingView) => boolean;
  onClear: () => void;
  onSelect: (filmId: string) => void;
  onClose: () => void;
}

/** A film and its coming screenings this week, among those the active filters let through. */
export function FilmDialog({ view, filmId, now, shows, onClear, onSelect, onClose }: Props) {
  const t = useTranslations();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);

  useEffect(() => {
    ref.current?.scrollTo(0, 0);
  }, [filmId]);

  const film = view.films[filmId];
  const coming = view.showings.filter((s) => s.filmIds.includes(filmId) && (s.day !== view.days[0] || !missed(s, now)));
  const showings = coming.filter(shows);
  const ugc = showings.find((s) => s.ugcFilmUrl)?.ugcFilmUrl;
  const links = [...(film.more?.links ?? []), ...(ugc ? [{ name: "UGC", url: ugc }] : [])];
  return (
    <dialog
      ref={ref}
      aria-labelledby="film-title"
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && ref.current?.close()}
      className="m-0 h-dvh max-h-none w-full max-w-none bg-(--film) text-(--on-film) backdrop:bg-dark/70 lg:m-auto lg:h-fit lg:w-fit lg:max-w-[1040px] lg:overflow-hidden dark:bg-bg dark:text-ink"
      style={filmColours(film)}
    >
      <button
        aria-label={t("close")}
        onClick={() => ref.current?.close()}
        className="fixed top-0 right-0 z-10 grid size-12 place-items-center bg-dark text-white focus-visible:-outline-offset-4 focus-visible:outline-white lg:absolute"
      >
        <svg aria-hidden width="16" height="16" stroke="currentColor" strokeWidth="2.4">
          <path d="M2 2l12 12M14 2L2 14" />
        </svg>
      </button>
      <div className="lg:flex lg:max-h-[min(690px,92vh)]">
        <Poster src={film.poster} className="aspect-2/3 h-[min(690px,92vh)] max-lg:hidden" />
        <div className="flex min-w-0 flex-col gap-3.5 px-4 pt-4 pb-7 text-[15px] lg:w-[580px] lg:gap-3 lg:overflow-y-auto lg:px-7 lg:pt-7">
          {/* On a phone, a small poster beside the title. */}
          <div className="flex gap-3.5 lg:contents">
            <Poster src={film.poster} className="aspect-2/3 w-33 self-start lg:hidden" />
            <div className="flex min-w-0 flex-1 flex-col justify-end gap-2.5 max-lg:pt-10 lg:contents">
              <h2 id="film-title" className="*:line-clamp-none lg:mr-12">
                <Title film={film} height={54} area={19600} max={44} min={24} on="both" />
              </h2>
              <div className="flex flex-wrap items-center gap-x-5.5 font-medium">
                <p>{[film.directors.join(", "), film.year, film.runtime && t("minutes", { n: film.runtime })].filter(Boolean).join(", ")}</p>
                {film.more?.rating != null && <Rating info={film.more} rating={film.more.rating} />}
                {film.originalTitle && <p className="w-full">{t("originalTitle", { title: film.originalTitle })}</p>}
              </div>
            </div>
          </div>
          {links.length > 0 && (
            <div className="flex flex-wrap gap-x-5">
              {links.map(({ name, url }) => (
                <a
                  key={name}
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                  className={`inline-flex h-11 items-center gap-1.5 font-semibold underline underline-offset-3 lg:h-8 ${name === "UGC" ? "lg:hidden" : ""}`}
                >
                  {name}
                  <svg aria-hidden width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.6">
                    <path d="M4.5 2H2v8h8V7.5M7 1.5h3.5V5M10.5 1.5l-5 5" />
                  </svg>
                </a>
              ))}
            </div>
          )}
          {film.synopsis && <p className="leading-[1.5]">{film.synopsis}</p>}
          {film.more && film.more.cast.length + film.more.countries.length > 0 && <MoreInfo key={filmId} info={film.more} />}
          {/* One strip of tickets, torn between the days. */}
          <div className="mt-1 bg-(--on-film) py-2.5 font-medium text-(--film) [--hole:var(--film)] lg:mt-auto dark:bg-(--film) dark:text-(--on-film) dark:[--hole:var(--bg)]">
            {coming.length > 0 && showings.length === 0 && <Empty onClear={onClear} />}
            {view.days.map((d) => (
              <Day key={d} view={view} day={d} filmId={filmId} showings={showings.filter((s) => s.day === d)} onSelect={onSelect} />
            ))}
          </div>
        </div>
      </div>
    </dialog>
  );
}

interface DayProps extends Pick<Props, "view" | "filmId" | "onSelect"> {
  day: string;
  showings: ShowingView[];
}

/** The day in its colour, or after a square of it where that would be hard to read; one row per cinema; under each time, its version. */
function Day({ view, day, filmId, showings, onSelect }: DayProps) {
  const t = useTranslations();
  const date = useDate();
  const describe = useDescribe();
  if (showings.length === 0) return null;
  const isToday = day === view.days[0];
  const coloured = view.films[filmId].ink === "dark"; // The strip is then black in light mode.
  // A screening that refuses a pass gets its own row, with its own logos.
  const rowOf = (s: ShowingView) => [s.cinemaId, ...s.passExceptions].join();
  return (
    <section className="not-first:before:perforation">
      <div className="px-3.5 lg:grid lg:grid-cols-[92px_minmax(0,1fr)] lg:gap-x-3 lg:px-4">
        <h3
          className={`flex items-center gap-1.5 py-1 font-display text-base leading-[1.1] font-extrabold whitespace-nowrap lg:h-8.5 lg:font-stretch-[74%] ${coloured ? "text-(--day) dark:text-inherit" : ""}`}
          style={{ "--day": dayColour(day) } as CSSProperties}
        >
          <span aria-hidden className={`size-[11px] bg-(--day) ${coloured ? "hidden dark:block" : ""}`} />
          <span className="lg:hidden">{isToday ? t("today") : date(day, { weekday: "long", day: "numeric" })}</span>
          <span className="max-lg:hidden">{isToday ? t("today") : date(day, { weekday: "short", day: "numeric" })}</span>
        </h3>
        <ul>
          {[...new Set(showings.map(rowOf))].map((row) => {
            const own = showings.filter((s) => rowOf(s) === row);
            const cinema = view.cinemas.find((c) => c.id === own[0].cinemaId)!;
            return (
              <li
                key={row}
                className="grid grid-cols-[142px_minmax(0,1fr)] gap-x-3 pt-1 pb-1.5 lg:grid-cols-[206px_minmax(0,1fr)] lg:pt-[5px] lg:pb-[3px]"
              >
                <div className="flex flex-col gap-[5px] pt-[3px] lg:h-[26px] lg:flex-row lg:items-center lg:gap-[9px] lg:pt-0">
                  <strong
                    className={`flex items-center gap-[7px] font-display text-[17px] leading-[1.1] font-[850] whitespace-nowrap ${cinema.name.length > 12 ? "font-stretch-[68%]" : "font-stretch-[88%]"}`}
                  >
                    <Mark cinemaId={cinema.id} className="size-5" />
                    {cinema.name}
                  </strong>
                  <Passes cinema={cinema} exceptions={own[0].passExceptions} />
                </div>
                <div className="grid grid-cols-2 gap-x-2 gap-y-1.5 lg:gap-x-1.5 lg:gap-y-1">
                  {own.map((s) => (
                    <div key={s.id} className={`text-[13px] leading-4 font-stretch-[90%] ${s.filmIds.length > 1 ? "col-span-full" : ""}`}>
                      <a href={s.bookingUrl ?? cinema.website} target="_blank" rel="noreferrer" title={s.room ?? undefined} className="block min-h-11">
                        <span className="sr-only">
                          {t("booking")} {cinema.name}
                        </span>
                        <strong className="block text-2xl leading-[25px] font-[850] font-stretch-[80%]">{clock(s.start)}</strong>
                        {describe(s)}
                      </a>
                      {s.filmIds
                        .filter((id) => id !== filmId)
                        .map((id) => (
                          <button key={id} onClick={() => onSelect(id)} className="block py-1 text-left underline underline-offset-3">
                            {t("with", { title: view.films[id].title })}
                          </button>
                        ))}
                    </div>
                  ))}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

/** Five stars filled to a tenth of a star, and the number of votes, linked to TMDB. */
function Rating({ info, rating }: { info: FilmInfo; rating: number }) {
  const t = useTranslations("more");
  const region = REGION[useLocale()];
  const label = `${rating.toLocaleString(region, { maximumFractionDigits: 1 })}/10`;
  const stars = (fill: string) => (
    <svg aria-hidden width="100" height="20" fill={fill} stroke="currentColor" strokeWidth="1.4" className="block max-w-none">
      {[0, 20, 40, 60, 80].map((x) => (
        <path key={x} d={STAR} transform={`translate(${x})`} />
      ))}
    </svg>
  );
  return (
    <p className="flex items-center gap-1.5 max-lg:w-full">
      <span role="img" aria-label={label} title={label} className="relative">
        {stars("none")}
        <span className="absolute inset-y-0 left-0 overflow-hidden" style={{ width: `${rating * 10}%` }}>
          {stars("currentColor")}
        </span>
      </span>
      <a
        href={info.links.find((l) => l.name === "TMDB")!.url}
        target="_blank"
        rel="noreferrer"
        aria-label={t("votes", { count: info.votes })}
        className="inline-flex h-11 items-center lg:h-8 underline underline-offset-3"
      >
        ({info.votes.toLocaleString(region)})
      </a>
    </p>
  );
}

function MoreInfo({ info }: { info: FilmInfo }) {
  const t = useTranslations("more");
  const region = REGION[useLocale()];
  const countries = new Intl.DisplayNames(region, { type: "region" });
  return (
    <details>
      <summary className="inline-flex h-11 list-none items-center font-semibold underline underline-offset-4 [&::-webkit-details-marker]:hidden">
        {t("label")}
      </summary>
      <div className="mt-1 grid gap-3">
        {info.cast.length > 0 && (
          <ul className="grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
            {info.cast.map(({ name, character }) => (
              <li key={`${name} ${character}`}>
                <span className="font-bold">{name}</span> {character}
              </li>
            ))}
          </ul>
        )}
        {info.countries.length > 0 && <p>{info.countries.map((c) => countries.of(c)).join(", ")}</p>}
      </div>
    </details>
  );
}
