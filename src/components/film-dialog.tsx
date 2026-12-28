import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { clock, missed } from "@/filters";
import type { FilmInfo } from "@/db/schema";
import type { View } from "@/view";
import { Title } from "./title";
import { filmColours, Passes, Poster, REGION, STAR, useDate, useDescribe } from "./ui";

interface Props {
  view: View;
  filmId: string;
  now: number;
  onSelect: (filmId: string) => void;
  onClose: () => void;
}

/** A film and all its coming screenings this week, whatever the active filters. */
export function FilmDialog({ view, filmId, now, onSelect, onClose }: Props) {
  const t = useTranslations();
  const date = useDate();
  const describe = useDescribe();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);

  useEffect(() => {
    ref.current?.scrollTo(0, 0);
  }, [filmId]);

  const film = view.films[filmId];
  const cinemaOf = new Map(view.cinemas.map((c) => [c.id, c]));
  const showings = view.showings.filter((s) => s.filmIds.includes(filmId) && (s.day !== view.days[0] || !missed(s, now)));
  return (
    <dialog
      ref={ref}
      aria-labelledby="film-title"
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && ref.current?.close()}
      className="m-0 h-dvh max-h-none w-full max-w-none bg-(--film) text-(--on-film) backdrop:bg-dark/70 lg:m-auto lg:h-fit lg:w-fit lg:max-w-[1180px] lg:overflow-hidden dark:bg-bg dark:text-ink"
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
      <div className="lg:flex lg:max-h-[min(780px,92vh)]">
        <Poster src={film.poster} className="aspect-2/3 w-full lg:h-[min(780px,92vh)] lg:w-auto" />
        <div className="flex min-w-0 flex-col gap-3.5 px-4 pt-4.5 pb-7 text-[15px] lg:w-[660px] lg:overflow-y-auto lg:px-8 lg:pt-8">
          <h2 id="film-title" className="*:line-clamp-none lg:mr-12">
            <Title film={film} height={64} area={27500} max={44} min={24} on="both" />
          </h2>
          <div className="flex flex-wrap items-center gap-x-5.5 font-medium">
            <p>{[film.directors.join(", "), film.year, film.runtime && t("minutes", { n: film.runtime })].filter(Boolean).join(", ")}</p>
            {film.more?.rating != null && <Rating info={film.more} rating={film.more.rating} />}
            {film.originalTitle && <p className="w-full">{t("originalTitle", { title: film.originalTitle })}</p>}
          </div>
          {film.more && (
            <div className="flex flex-wrap gap-x-5">
              {film.more.links.map(({ name, url }) => (
                <a key={name} href={url} target="_blank" rel="noreferrer" className="inline-flex h-11 items-center gap-1.5 font-semibold underline underline-offset-3">
                  {name}
                  <svg aria-hidden width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.6">
                    <path d="M4.5 2H2v8h8V7.5M7 1.5h3.5V5M10.5 1.5l-5 5" />
                  </svg>
                </a>
              ))}
            </div>
          )}
          {film.synopsis && <p className="max-w-[580px] leading-[1.5] lg:text-base">{film.synopsis}</p>}
          {film.more && film.more.cast.length + film.more.countries.length > 0 && <MoreInfo key={filmId} info={film.more} />}
          <ul className="grid grid-cols-3 gap-1.5 pt-1 lg:mt-auto lg:grid-cols-4">
            {showings.map((s) => {
              const cinema = cinemaOf.get(s.cinemaId)!;
              const others = s.filmIds.filter((id) => id !== filmId);
              return (
                <li key={s.id} className="flex flex-col bg-(--on-film) text-sm leading-[18px] font-medium text-(--film) dark:bg-(--film) dark:text-(--on-film)">
                  <a
                    href={s.bookingUrl ?? cinema.website}
                    target="_blank"
                    rel="noreferrer"
                    title={s.room ?? undefined}
                    className="flex flex-1 flex-col px-2.5 pt-2 pb-2.5"
                  >
                    <span className="sr-only">{t("booking")}</span>
                    <span>{s.day === view.days[0] ? t("today") : date(s.day, { weekday: "short", day: "numeric" })}</span>
                    <strong className="text-[25px] leading-[29px] font-[850] lg:text-[27px] lg:leading-[31px] font-stretch-[80%]">{clock(s.start)}</strong>
                    <strong>{cinema.name}</strong>
                    <span className="mb-2">{describe(s)}</span>
                    <span className="mt-auto">
                      <Passes cinema={cinema} exceptions={s.passExceptions} />
                    </span>
                  </a>
                  {others.map((id) => (
                    <button key={id} onClick={() => onSelect(id)} className="px-2.5 pb-2.5 text-left underline underline-offset-3">
                      {t("with", { title: view.films[id].title })}
                    </button>
                  ))}
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </dialog>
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
        className="inline-flex h-11 items-center underline underline-offset-3"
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
