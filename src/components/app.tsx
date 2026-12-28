"use client";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition, type CSSProperties } from "react";
import { refresh } from "../../app/actions";
import { brusselsClock, highlights, inOrder, missed, noFilters, showsCinema, showsScreening, type Filters } from "@/filters";
import { locales } from "@/routing";
import type { View } from "@/view";
import { FilmDialog } from "./film-dialog";
import { FilterBar } from "./filter-bar";
import { Highlights } from "./highlights";
import { List, Timetable } from "./timetable";
import { Search } from "./search";
import { dayColour, useDate } from "./ui";

const STORAGE_KEY = "filters";

export function App({ view, loadedAt }: { view: View; loadedAt: number }) {
  const t = useTranslations();
  const locale = useLocale();
  const date = useDate();
  const router = useRouter();
  const [chosenDay, setDay] = useState(view.days[0]);
  const [filters, setFilters] = useState<Filters>(noFilters);
  const [filmId, setFilmId] = useState<string | null>(null);
  const [time, setTime] = useState(loadedAt);
  const [refreshing, startRefresh] = useTransition();
  const [fresh, setFresh] = useState(false);

  useEffect(() => {
    // Read after the first render: the server does not know the remembered filters.
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFilters({ ...noFilters, ...JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}") });
    } catch {} // Unreadable: start without filters.
  }, []);
  useEffect(() => {
    const timer = setInterval(() => setTime(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const { today, minutes: now } = brusselsClock(time);
  const dayIsOver = today > view.days[0];
  useEffect(() => {
    if (dayIsOver) router.refresh();
  }, [dayIsOver, router]);

  const changeFilters = (next: Filters) => {
    setFilters(next);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  };

  const updatedAt = view.cinemas.map((c) => c.updatedAt ?? "").toSorted().at(-1);
  const updated = updatedAt && t("updated", { when: date(updatedAt, { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" }) });
  const day = view.days.includes(chosenDay) ? chosenDay : view.days[0];
  const cinemas = inOrder(view.cinemas, filters.favourites).filter((c) => showsCinema(c, filters));
  const cinemaOf = new Map(view.cinemas.map((c) => [c.id, c]));
  const onDay = (d: string) => view.showings.filter((s) => s.day === d && showsScreening(s, cinemaOf.get(s.cinemaId)!, view.films, filters));
  const showings = onDay(day);
  const isToday = day === view.days[0];
  const top = highlights(isToday ? [showings.filter((s) => !missed(s, now)), onDay(view.days[1])] : [showings], view.films);
  const shared = { view, day, cinemas, showings, now: isToday ? now : null, onSelect: setFilmId };

  return (
    <div className="pb-5" style={{ "--accent": dayColour(day) } as CSSProperties}>
      {/* Title artwork in one ink; the last line sharpens soft shadows. */}
      <svg aria-hidden width="0" height="0" className="absolute">
        <filter id="ink" colorInterpolationFilters="sRGB">
          <feColorMatrix values="0 0 0 0 0.08  0 0 0 0 0.07  0 0 0 0 0.06  0 0 0 1.6 -0.3" />
        </filter>
      </svg>
      <header className="relative z-20 bg-bg max-lg:h-[158px] max-lg:has-[details[open]]:fixed max-lg:has-[details[open]]:inset-x-0 max-lg:has-[details[open]]:top-0">
        <nav aria-label={t("day")} className="flex border-accent transition-colors max-lg:border-b-6">
          {view.days.map((d, i) => (
            <button
              key={d}
              aria-pressed={d === day}
              aria-label={[i === 0 && t("today"), date(d, { weekday: "long", day: "numeric", month: "long" })].filter(Boolean).join(", ")}
              onClick={() => setDay(d)}
              className="h-[46px] min-w-0 flex-[1_1_0] overflow-hidden font-display text-[15px] font-extrabold whitespace-nowrap text-dark transition-[flex-grow] duration-300 ease-out focus-visible:-outline-offset-4 focus-visible:outline-dark aria-pressed:grow-[2.4] motion-reduce:transition-none lg:h-11 lg:px-4 lg:text-left"
              style={{ background: dayColour(d) }}
            >
              <span className="lg:hidden">{date(d, d === day ? { weekday: "short", day: "numeric" } : { day: "numeric" })}</span>
              <span className="max-lg:hidden">
                {[i === 0 && t("today"), (i > 0 || d === day) && date(d, { weekday: d === day ? "long" : "short", day: "numeric" })]
                  .filter(Boolean)
                  .join(", ")}
              </span>
            </button>
          ))}
        </nav>
        <div className="flex flex-wrap items-center px-4 max-lg:pb-3 lg:gap-x-6 lg:px-6 lg:pt-2 lg:pb-3">
          <h1 className="font-display text-[19px] font-black font-stretch-[75%] lg:text-[21px]">{t("title")}</h1>
          <div className="order-last w-full lg:order-none lg:w-auto">
            <FilterBar cinemas={view.cinemas} filters={filters} onChange={changeFilters} />
          </div>
          <div className="ml-auto flex items-center gap-3">
            <p className="text-[13px] text-mute max-xl:hidden">{updated}</p>
            <Search view={view} now={now} onSelect={setFilmId} />
            <nav aria-label={t("language")} className="flex text-[15px] font-medium">
              {locales.map((l) => (
                <a
                  key={l}
                  href={`/${l}`}
                  hrefLang={l}
                  aria-current={l === locale ? "true" : undefined}
                  className="px-1.5 py-3 underline-offset-3 hover:underline aria-[current]:font-extrabold"
                >
                  {l.toUpperCase()}
                </a>
              ))}
            </nav>
          </div>
        </div>
      </header>
      <main>
        <div className="max-lg:hidden">
          <Highlights view={view} day={day} showings={top} onSelect={setFilmId} />
          <Timetable {...shared} />
        </div>
        <div className="lg:hidden">
          <List {...shared} />
        </div>
      </main>
      <footer className="mx-4 mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t-3 border-ink pt-3 text-[13px] text-mute lg:mx-6">
        <p className="xl:hidden">{updated}</p>
        {process.env.NODE_ENV === "development" && (
          <>
            <button
              disabled={refreshing}
              onClick={() => startRefresh(async () => setFresh(!(await refresh())))}
              className="h-9 font-semibold text-ink underline disabled:opacity-60"
            >
              {t(refreshing ? "refreshing" : "refresh")}
            </button>
            <span role="status">{fresh && !refreshing && t("tooRecent")}</span>
          </>
        )}
        <a href="https://www.themoviedb.org/" target="_blank" rel="noreferrer" className="flex items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element -- a small SVG */}
          <img src="/tmdb.svg" alt="" className="h-3" />
          {t("tmdb")}
        </a>
      </footer>
      {filmId && view.films[filmId] && (
        <FilmDialog view={view} filmId={filmId} now={now} onSelect={setFilmId} onClose={() => setFilmId(null)} />
      )}
    </div>
  );
}
