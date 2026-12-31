import { useLocale, useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import type { PassId } from "@/cinemas";
import { AUDIO, flip, flipCinema, GENRES, NO_GENRE, noFilters, onlyFavourites, PASSES, showsCinema, startFrom, SUBTITLES, type Filters } from "@/filters";
import type { CinemaView } from "@/view";
import { CinemaMap } from "./map";
import { Mark } from "./mark";
import { Stretched } from "./title";
import { Dropdown, PASS_NAME, PassImage, PassLogo, STAR, useDate } from "./ui";

interface Props {
  cinemas: CinemaView[];
  filters: Filters;
  onChange: (filters: Filters) => void;
}

/** "All genres at 12 cinemas in any version": each part opens its choices. Three short words on a phone. */
export function FilterBar({ cinemas, filters, onChange }: Props) {
  const t = useTranslations();
  const locale = useLocale();
  /** The cinema under the mouse, in the list or on the map: both show it. */
  const [pointed, setPointed] = useState<string | null>(null);
  const set = (change: Partial<Filters>) => onChange({ ...filters, ...change });

  const genreName = (id: number) => t(`genres.${id}` as "genres.0");
  const genres = [...GENRES.toSorted((a, b) => genreName(a).localeCompare(genreName(b), locale)), NO_GENRE];
  const chosen = genres.filter((g) => filters.genres.includes(g)).map(genreName);
  const manyGenres = t("genres.count", { count: chosen.length });

  const shown = cinemas.filter((c) => showsCinema(c, filters)).length;
  const starred = onlyFavourites(filters);
  const cinemaCount = t("cinemas.count", { count: shown });

  const audio = AUDIO.filter((a) => filters.audio.includes(a)).map((a) => t(`version.${a}`)).join(", ");
  const languages = SUBTITLES.filter((l) => filters.subtitles.includes(l)).join("/").toUpperCase();
  const subtitles = languages && t("version.st", { languages });
  const version = [audio, subtitles].filter(Boolean).join(" ");
  const choices = filters.audio.length + filters.subtitles.length;

  return (
    <div className="grid grid-cols-3 gap-2.5 font-display text-[17px] font-bold font-stretch-[78%] whitespace-nowrap lg:flex lg:items-center lg:font-stretch-[85%]">
      <Filter
        short={chosen.length > 1 ? manyGenres : (chosen[0] ?? t("genres.short"))}
        long={chosen.length > 2 ? manyGenres : chosen.join(", ") || t("genres.all")}
        width="lg:w-[600px]"
      >
        <All onClick={() => set({ genres: [] })} />
        <div className="-ml-[7px] flex flex-wrap gap-x-[5px] gap-y-2 pt-1 text-[23px] lg:gap-y-2.5 lg:text-[27px]">
          {genres.map((g) => (
            <Word key={g} on={filters.genres.includes(g)} faded={chosen.length > 0} onClick={() => set({ genres: flip(filters.genres, g) })}>
              {genreName(g)}
            </Word>
          ))}
        </div>
      </Filter>
      <span className="max-lg:hidden">{t("cinemas.in")}</span>
      <Filter short={shown < cinemas.length ? cinemaCount : t("cinemas.short")} long={cinemaCount} width="lg:w-[980px]">
        <div className="flex items-center gap-5 lg:gap-6">
          <All onClick={() => set({ cinemas: [], startedFrom: [] })} />
          {filters.favourites.length > 0 && (
            <button
              aria-pressed={starred}
              onClick={() => set({ cinemas: starred ? [] : filters.favourites, startedFrom: [] })}
              className="flex h-11 items-center font-sans text-sm font-semibold font-stretch-100%"
            >
              <span className={`-mx-[7px] flex h-[30px] items-center gap-[5px] px-[7px] ${starred ? "bg-accent text-dark" : ""}`}>
                <svg aria-hidden width="18" height="18" viewBox="0 0 20 20" stroke="currentColor" strokeWidth="1.6" fill={starred ? "currentColor" : "none"}>
                  <path d={STAR} />
                </svg>
                {t("cinemas.favourites")}
              </span>
            </button>
          )}
          {PASSES.map((id) => {
            const on = filters.startedFrom.includes(id);
            return (
              <button key={id} aria-pressed={on} onClick={() => set(startFrom(flip(filters.startedFrom, id), cinemas))} className="flex h-11 items-center">
                <PassImage
                  pass={id}
                  label={t("cinemas.accepts", { pass: PASS_NAME[id] })}
                  className={`h-[26px] ${on ? "" : "opacity-40 grayscale dark:opacity-50"}`}
                />
              </button>
            );
          })}
        </div>
        <div className="gap-6 lg:flex lg:items-start">
          <ul className="min-w-0 flex-1 lg:grid lg:grid-flow-col lg:grid-cols-2 lg:grid-rows-[repeat(6,auto)] lg:gap-x-7">
            {cinemas.map((c, i) => (
              <li key={c.id} onMouseEnter={() => setPointed(c.id)} onMouseLeave={() => setPointed(null)} className="border-t-2 border-ink">
                <CinemaChoice number={i + 1} cinema={c} filters={filters} pointed={pointed === c.id} onChange={set} />
              </li>
            ))}
          </ul>
          <CinemaMap
            cinemas={cinemas}
            filters={filters}
            pointed={pointed}
            onPoint={setPointed}
            onChange={set}
            className="order-first w-[272px] max-lg:hidden"
          />
        </div>
      </Filter>
      <span className="max-lg:hidden">{t("version.in")}</span>
      <Filter
        short={choices === 0 ? t("version.short") : version.length < 10 ? version : t("version.count", { count: choices })}
        long={[audio || t("version.any"), subtitles].filter(Boolean).join(" ")}
        width="lg:w-[560px]"
      >
        <All onClick={() => set({ audio: noFilters.audio, subtitles: noFilters.subtitles })} />
        <VersionRow label={t("version.label")}>
          <Word on={filters.audio.includes("original")} faded={audio !== ""} onClick={() => set({ audio: flip(filters.audio, "original") })}>
            {t("version.original")}
          </Word>
          <span aria-hidden className="mx-1 mb-2 h-5 w-px bg-mute lg:mx-2 lg:mb-0 lg:h-auto lg:self-stretch" />
          <span role="group" aria-label={t("version.dubbedIn")}>
            <span aria-hidden className="block px-[7px] font-sans text-[13px] leading-[18px] font-normal font-stretch-100% text-mute">
              {t("version.dubbedIn")}
            </span>
            <span className="flex gap-1.5">
              {(["fr", "nl"] as const).map((l) => (
                <Word key={l} on={filters.audio.includes(l)} faded={audio !== ""} onClick={() => set({ audio: flip(filters.audio, l) })}>
                  {t(`version.languages.${l}`)}
                </Word>
              ))}
            </span>
          </span>
        </VersionRow>
        <VersionRow label={t("version.subtitles")}>
          {SUBTITLES.map((l) => (
            <Word
              key={l}
              on={filters.subtitles.includes(l)}
              faded={subtitles !== ""}
              onClick={() => set({ subtitles: flip(filters.subtitles, l) })}
            >
              {t(`version.languages.${l}`)}
            </Word>
          ))}
        </VersionRow>
        <p className="border-t-3 border-ink pt-2 font-sans text-[13px] font-normal font-stretch-100% whitespace-normal text-mute">
          {t("version.unstatedHidden")}
        </p>
      </Filter>
    </div>
  );
}

function Filter({ short, long, width, children }: { short: string; long: string; width: string; children: ReactNode }) {
  const t = useTranslations();
  return (
    <Dropdown
      className="gap-1.5 border-b-3 border-accent transition-colors px-1.5 max-lg:justify-between"
      panel={`left-0 ${width}`}
      label={
        <>
          <span className="truncate lg:hidden">{short}</span>
          <span className="max-lg:hidden">{long}</span>
          <svg aria-hidden width="10" height="6" fill="none" stroke="currentColor" strokeWidth="1.8" className="shrink-0 group-open:rotate-180">
            <path d="M1 1l4 4 4-4" />
          </svg>
        </>
      }
    >
      <div className="px-4 py-3.5 max-lg:min-h-0 max-lg:flex-1 max-lg:overflow-y-auto">{children}</div>
      <button
        onClick={(e) => (e.currentTarget.closest("details")!.open = false)}
        className="h-14 shrink-0 bg-accent font-extrabold font-stretch-100% text-dark focus-visible:-outline-offset-4 focus-visible:outline-dark lg:hidden"
      >
        {t("show")}
      </button>
    </Dropdown>
  );
}

function All({ onClick }: { onClick: () => void }) {
  return (
    <button onClick={onClick} className="h-11 font-sans text-sm font-semibold font-stretch-100% underline underline-offset-4">
      {useTranslations()("all")}
    </button>
  );
}

/** A choice written as text, on the day's colour once chosen; the others then fade. */
function Word({ on, faded, onClick, children }: { on: boolean; faded: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button aria-pressed={on} onClick={onClick} className={`h-9 px-[7px] leading-9 transition-shadow hover:shadow-[inset_0_-4px_var(--accent)] ${on ? "bg-accent text-dark" : faded ? "text-mute" : ""}`}>
      {children}
    </button>
  );
}

function VersionRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className="items-end border-t-3 border-ink py-2.5 lg:flex">
      <strong className="block w-29 shrink-0 font-sans text-[15px] font-bold font-stretch-100% lg:text-base lg:leading-[38px]">{label}</strong>
      <div className="-ml-[7px] flex items-end gap-1.5 text-[22px] lg:text-[27px]">{children}</div>
    </div>
  );
}

/**
 * The name, struck out when excluded; the passes, linked to their source; a star that puts the cinema
 * first in the timetable, its position there, and an arrow to move it up.
 */
function CinemaChoice(props: { number: number; cinema: CinemaView; filters: Filters; pointed: boolean; onChange: (change: Partial<Filters>) => void }) {
  const { number, cinema, filters, pointed, onChange } = props;
  const t = useTranslations();
  const date = useDate();
  const on = showsCinema(cinema, filters);
  const { favourites } = filters;
  const position = favourites.indexOf(cinema.id);
  const conditions = PASSES.flatMap((id) => cinema.passes[id].conditions);
  return (
    <>
      <div className={`flex items-center ${on ? "" : "text-mute"}`}>
        <span aria-hidden className="w-6 shrink-0 font-sans text-[15px] font-stretch-100% max-lg:hidden">
          {number}
        </span>
        <Mark cinemaId={cinema.id} className="mr-2 size-5.5" />
        <button
          aria-pressed={filters.cinemas.includes(cinema.id)}
          onClick={() => onChange(flipCinema(filters, cinema.id))}
          className={`min-h-11 min-w-0 flex-1 lg:min-h-10 text-left ${on ? "" : "line-through decoration-2"} ${pointed ? "lg:underline lg:decoration-accent lg:decoration-4 lg:underline-offset-4 lg:[&>span]:overflow-visible" : ""}`}
        >
          <Stretched text={cinema.name} max={22} min={17} />
        </button>
        <span className="w-6 shrink-0">
          {position > 0 && (
            <button
              aria-label={t("cinemas.moveUp", { cinema: cinema.name })}
              onClick={() => onChange({ favourites: favourites.with(position, favourites[position - 1]).with(position - 1, cinema.id) })}
              className="grid h-11 w-full place-items-center lg:h-10"
            >
              <svg aria-hidden width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M6 11V1.5M1.5 6L6 1.5 10.5 6" />
              </svg>
            </button>
          )}
        </span>
        <span className="flex gap-1.5">
          {PASSES.map((id: PassId) => {
            const { status, sourceUrl, checkedOn } = cinema.passes[id];
            const checked = date(checkedOn, { day: "numeric", month: "long", year: "numeric" });
            return (
              <a key={id} href={sourceUrl} target="_blank" rel="noreferrer" title={t("cinemas.source", { date: checked })} className="flex">
                <PassLogo pass={id} status={status} />
              </a>
            );
          })}
        </span>
        <button
          aria-label={t("cinemas.favourite", { cinema: cinema.name })}
          aria-pressed={position >= 0}
          onClick={() => onChange({ favourites: flip(favourites, cinema.id) })}
          className="group/star flex h-11 w-12 items-center justify-end lg:h-10 gap-1 font-sans text-[15px] font-stretch-100%"
        >
          {position >= 0 && position + 1}
          <svg aria-hidden width="20" height="20" stroke="currentColor" strokeWidth="1.6" fill={position < 0 ? "none" : "currentColor"}>
            <path d={STAR} className="group-hover/star:fill-accent" />
          </svg>
        </button>
      </div>
      {conditions.length > 0 && (
        <p className="-mt-1 pb-1.5 lg:pl-6 font-sans text-[13px] leading-4 font-normal font-stretch-100% whitespace-normal text-mute first-letter:uppercase">
          {conditions.map((c) => t(`passConditions.${c}` as "passConditions.onSiteOnly")).join(", ")}
        </p>
      )}
    </>
  );
}
