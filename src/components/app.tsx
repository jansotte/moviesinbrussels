"use client";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { refresh } from "../../app/actions";
import { brusselsClock, inOrder, noFilters, showsCinema, showsScreening, type Filters } from "@/filters";
import { locales } from "@/routing";
import type { View } from "@/view";
import { FilmDialog } from "./film-dialog";
import { FilterBar } from "./filter-bar";
import { Picks } from "./picks";
import { List, Timetable } from "./timetable";
import { Search } from "./search";
import { Segments, useDate } from "./ui";

const STORAGE_KEY = "filters";

export function App({ view, loadedAt }: { view: View; loadedAt: number }) {
  const t = useTranslations();
  const locale = useLocale();
  const date = useDate();
  const router = useRouter();
  const [page, setPage] = useState<"timetable" | "picks">("timetable");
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
  const day = view.days.includes(chosenDay) ? chosenDay : view.days[0];
  const cinemas = inOrder(view.cinemas, filters.favourites).filter((c) => showsCinema(c, filters));
  const cinemaOf = new Map(view.cinemas.map((c) => [c.id, c]));
  const active = page === "picks" ? { ...filters, release: noFilters.release } : filters;
  const showings = view.showings.filter((s) => s.day === day && showsScreening(s, cinemaOf.get(s.cinemaId)!, active));
  const shared = { view, day, cinemas, showings, now: day === view.days[0] ? now : null, onSelect: setFilmId };

  return (
    <div className="mx-auto max-w-[1600px] p-4 sm:px-8 sm:py-5">
      <header className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-3">
        <h1 className="text-xl font-bold tracking-tight">{t("title")}</h1>
        <nav aria-label={t("language")} className="ml-auto flex text-sm lg:order-last lg:ml-0">
          {locales.map((l) => (
            <a
              key={l}
              href={`/${l}`}
              hrefLang={l}
              aria-current={l === locale ? "true" : undefined}
              className="px-2 py-3 text-mute aria-[current]:font-bold aria-[current]:text-ink"
            >
              {l.toUpperCase()}
            </a>
          ))}
        </nav>
        <div className="flex w-full items-center gap-3 sm:w-auto">
          <Segments
            label={t("title")}
            value={page}
            onChange={setPage}
            options={[
              { value: "timetable", label: t("timetable") },
              { value: "picks", label: t("picks") },
            ]}
          />
          {updatedAt && (
            <p className="text-xs text-mute">
              {t("updated", { when: date(updatedAt, { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" }) })}
            </p>
          )}
        </div>
        <Search view={view} now={now} onSelect={setFilmId} />
      </header>
      <div className="relative mb-5 flex flex-wrap gap-2.5">
        <Segments
          label={t("day")}
          value={day}
          onChange={setDay}
          options={view.days.map((d, i) => ({
            value: d,
            label: i === 0 ? t("today") : date(d, { weekday: "short", day: "numeric" }),
          }))}
        />
        <FilterBar cinemas={view.cinemas} filters={filters} onChange={changeFilters} showRelease={page === "timetable"} />
      </div>
      <main>
        {page === "picks" ? (
          <Picks {...shared} />
        ) : (
          <>
            <div className="hidden md:block">
              <Timetable {...shared} />
            </div>
            <div className="md:hidden">
              <List {...shared} />
            </div>
          </>
        )}
      </main>
      <footer className="mt-8 flex flex-wrap items-center gap-4 border-t border-line pt-4 text-xs text-mute">
        {process.env.NODE_ENV === "development" && (
          <>
            <button
              disabled={refreshing}
              onClick={() => startRefresh(async () => setFresh(!(await refresh())))}
              className="h-9 rounded-lg border border-line px-3 text-sm font-medium text-ink disabled:opacity-60"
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
