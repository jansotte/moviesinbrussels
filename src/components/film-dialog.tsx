import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { clock } from "@/filters";
import type { FilmInfo } from "@/db/schema";
import type { View } from "@/view";
import { Poster } from "./picks";
import { Passes, REGION, useDate, useDescribe } from "./ui";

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
  // Braces matter: Chrome's scrollTo returns a promise, which React would take for a cleanup function.
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  useEffect(() => {
    ref.current?.scrollTo(0, 0);
  }, [filmId]);

  const film = view.films[filmId];
  const cinemaOf = new Map(view.cinemas.map((c) => [c.id, c]));
  const showings = view.showings.filter((s) => s.filmIds.includes(filmId) && (s.day !== view.days[0] || s.start >= now));
  return (
    <dialog
      ref={ref}
      aria-labelledby="film-title"
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && ref.current?.close()}
      className="m-0 h-dvh max-h-none w-full max-w-none bg-bg text-ink backdrop:bg-black/50 sm:m-auto sm:h-auto sm:max-h-[90vh] sm:max-w-xl sm:rounded-2xl"
    >
      <div className="p-4 sm:p-6">
        <button
          aria-label={t("close")}
          onClick={() => ref.current?.close()}
          className="sticky top-4 float-right grid size-11 place-items-center rounded-lg bg-panel"
        >
          <svg aria-hidden width="14" height="14" stroke="currentColor" strokeWidth="2">
            <path d="M1 1l12 12M13 1L1 13" />
          </svg>
        </button>
        <div className="flex gap-4">
          <Poster src={film.poster} className="w-28 rounded-lg" />
          <div className="grid content-start gap-1.5 text-sm text-mute">
            <h2 id="film-title" className="text-2xl leading-tight font-bold tracking-tight text-ink">
              {film.title}
            </h2>
            {film.originalTitle && <p>{t("originalTitle", { title: film.originalTitle })}</p>}
            <p>{film.directors.join(", ")}</p>
            <p>{[film.year, film.runtime && t("minutes", { n: film.runtime })].filter(Boolean).join(" · ")}</p>
            {film.more && film.more.rating !== null && <Rating info={film.more} rating={film.more.rating} />}
            {film.more && (
              <p className="flex flex-wrap gap-x-3">
                {film.more.links.map(({ name, url }) => (
                  <a key={name} href={url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 py-1 underline-offset-2 hover:underline">
                    {name}
                    <svg aria-hidden width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.3">
                      <path d="M5 2H1.5v8.5H10V7M7 1.5h3.5V5M10.5 1.5L5.5 6.5" />
                    </svg>
                  </a>
                ))}
              </p>
            )}
            {showings.some((s) => s.release === "rare") && <p className="font-semibold text-accent">{t("release.rare")}</p>}
          </div>
        </div>
        {film.synopsis && <p className="mt-4 text-sm leading-relaxed text-mute">{film.synopsis}</p>}
        {film.more && film.more.cast.length + film.more.countries.length > 0 && <MoreInfo key={filmId} info={film.more} />}
        {view.days.map((day) => {
          const rows = Map.groupBy(
            showings.filter((s) => s.day === day),
            (s) => [s.cinemaId, s.filmIds, describe(s), s.passExceptions].join("|"),
          );
          return rows.size === 0 ? null : (
            <section key={day} className="mt-5">
              <h3 className="pb-2 font-bold first-letter:uppercase">
                {day === view.days[0] ? t("today") : date(day, { weekday: "long", day: "numeric", month: "long" })}
              </h3>
              {[...rows].map(([key, group]) => {
                const [first] = group;
                const cinema = cinemaOf.get(first.cinemaId)!;
                return (
                  <div key={key} className="flex items-center justify-between gap-3 border-t border-line py-2.5">
                    <div className="grid gap-0.5 text-sm">
                      <strong className="font-semibold">{cinema.name}</strong>
                      <span className="text-mute">{describe(first)}</span>
                      {first.filmIds.length > 1 && (
                        <span className="text-mute">
                          {t("with")}{" "}
                          {first.filmIds
                            .filter((id) => id !== filmId)
                            .map((id, i) => (
                              <span key={id}>
                                {i > 0 && ", "}
                                <button className="underline" onClick={() => onSelect(id)}>
                                  {view.films[id].title}
                                </button>
                              </span>
                            ))}
                        </span>
                      )}
                      <Passes cinema={cinema} exceptions={first.passExceptions} />
                    </div>
                    <div className="flex flex-wrap justify-end gap-1.5">
                      {group.map((s) => (
                        <a
                          key={s.id}
                          href={s.bookingUrl ?? cinema.website}
                          target="_blank"
                          rel="noreferrer"
                          title={s.room ?? undefined}
                          aria-label={t("booking", { time: clock(s.start), cinema: cinema.name })}
                          className="grid h-11 place-items-center rounded-lg bg-ink px-3 font-semibold text-bg"
                        >
                          {clock(s.start)}
                        </a>
                      ))}
                    </div>
                  </div>
                );
              })}
            </section>
          );
        })}
      </div>
    </dialog>
  );
}

const STAR = "M10 1.5l2.6 5.5 6 .8-4.4 4.2 1.1 6L10 15.1 4.7 18l1.1-6L1.4 7.8l6-.8z";

/** Five stars filled to a tenth of a star, and the number of votes, linked to TMDB. */
function Rating({ info, rating }: { info: FilmInfo; rating: number }) {
  const t = useTranslations("more");
  const region = REGION[useLocale()];
  const label = `${rating.toLocaleString(region, { maximumFractionDigits: 1 })}/10`;
  const stars = (
    <svg aria-hidden width="100" height="20" fill="currentColor">
      {[0, 20, 40, 60, 80].map((x) => (
        <path key={x} d={STAR} transform={`translate(${x})`} />
      ))}
    </svg>
  );
  return (
    <p className="flex items-center gap-1.5">
      <span role="img" aria-label={label} title={label} className="relative text-line">
        {stars}
        <span className="absolute inset-y-0 left-0 overflow-hidden text-ink" style={{ width: `${rating * 10}%` }}>
          {stars}
        </span>
      </span>
      <a
        href={info.links.find((l) => l.name === "TMDB")!.url}
        target="_blank"
        rel="noreferrer"
        aria-label={t("votes", { count: info.votes })}
        className="py-1 underline-offset-2 hover:underline"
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
    <details className="mt-4 text-sm">
      <summary className="inline-flex h-11 list-none items-center rounded-lg border border-line px-3 font-medium [&::-webkit-details-marker]:hidden">
        {t("label")}
      </summary>
      <div className="mt-3 grid gap-3 text-mute">
        {info.cast.length > 0 && (
          <ul className="grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
            {info.cast.map(({ name, character }) => (
              <li key={`${name} ${character}`}>
                <span className="font-semibold text-ink">{name}</span> {character}
              </li>
            ))}
          </ul>
        )}
        {info.countries.length > 0 && <p>{info.countries.map((c) => countries.of(c)).join(", ")}</p>}
      </div>
    </details>
  );
}
