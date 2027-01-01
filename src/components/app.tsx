"use client";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useState, type CSSProperties } from "react";
import { flushSync } from "react-dom";
import { brusselsClock, dayColour, highlights, inOrder, missed, noFilters, showsCinema, showsScreening, type Filters } from "@/filters";
import { locales } from "@/routing";
import type { ShowingView, View } from "@/view";
import { Empty } from "./empty";
import { FilmDialog } from "./film-dialog";
import { FilterBar } from "./filter-bar";
import { Footer } from "./footer";
import { Highlights } from "./highlights";
import { PrintedProgramme } from "./programme";
import { List, Timetable } from "./timetable";
import { Search } from "./search";
import { tabIcon, Ticket } from "./ticket";
import { useDate } from "./ui";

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
  const [printing, setPrinting] = useState(false);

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
  useEffect(() => {
    document.querySelector<HTMLLinkElement>("link[rel=icon]")!.href = tabIcon(day);
  }, [day]);
  const cinemas = inOrder(view.cinemas, filters.favourites).filter((c) => showsCinema(c, filters));
  const cinemaOf = new Map(view.cinemas.map((c) => [c.id, c]));
  const shows = (s: ShowingView) => showsScreening(s, cinemaOf.get(s.cinemaId)!, view.films, filters);
  const onDay = (d: string) => view.showings.filter((s) => s.day === d && shows(s));
  const showings = onDay(day);
  const isToday = day === view.days[0];
  const top = highlights(isToday ? [showings.filter((s) => !missed(s, now)), onDay(view.days[1])] : [showings], view.films);
  // Only the filters are to blame: some of these cinemas do have screenings.
  const empty = showings.length === 0 && (cinemas.length === 0 || cinemas.some((c) => c.days[day].status === "screenings"));
  const incomplete = cinemas.filter((c) => c.failing || c.days[day].partial || !["screenings", "none"].includes(c.days[day].status));
  const nextDay = () => {
    setDay(view.days[view.days.indexOf(day) + 1]);
    scrollTo(0, 0);
  };
  const clearFilters = () => changeFilters({ ...noFilters, favourites: filters.favourites, byFilm: filters.byFilm });
  const print = async () => {
    if (printing) return; // Still waiting for the posters.
    flushSync(() => setPrinting(true));
    const posters = [...document.querySelectorAll<HTMLImageElement>("[data-print] img")].map((img) => img.decode());
    await Promise.race([Promise.allSettled(posters), new Promise((resolve) => setTimeout(resolve, 5000))]);
    window.print();
    // Back to the page at the next click or key: "afterprint" comes too early on iPhones.
    const back = new AbortController();
    for (const event of ["pointerdown", "keydown"]) {
      addEventListener(event, () => (back.abort(), setPrinting(false)), { signal: back.signal });
    }
  };
  const shared = { view, day, cinemas, showings, now: isToday ? now : null, onSelect: setFilmId, byFilm: filters.byFilm, onByFilm: (byFilm: boolean) => changeFilters({ ...filters, byFilm }) };

  return (
    <>
      {printing && <PrintedProgramme view={view} now={now} />}
      <div className={`flex min-h-dvh flex-col ${printing ? "print:hidden" : ""}`} style={{ "--accent": dayColour(day) } as CSSProperties}>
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
                className="h-[46px] min-w-0 flex-[1_1_0] overflow-hidden text-[15px] font-semibold whitespace-nowrap text-dark transition-[flex-grow] duration-300 ease-out focus-visible:-outline-offset-4 focus-visible:outline-dark aria-pressed:grow-[2.4] aria-pressed:font-extrabold motion-reduce:transition-none lg:h-11 lg:px-4 lg:text-left"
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
            <h1 className="flex items-center gap-2 font-display text-[19px] font-black font-stretch-[75%] whitespace-nowrap max-[359px]:text-[17px] lg:gap-2.5 lg:text-[21px]">
              <Ticket day={day} className="w-6 max-[379px]:hidden lg:w-8.5" />
              {t("title")}
            </h1>
            <div className="order-last w-full lg:order-none lg:w-auto">
              <FilterBar cinemas={view.cinemas} filters={filters} onChange={changeFilters} />
            </div>
            <div className="ml-auto flex items-center gap-3 max-[359px]:gap-0">
              <p className="text-[13px] text-mute max-xl:hidden">{updated}</p>
              <Search view={view} now={now} onSelect={setFilmId} />
              <nav aria-label={t("language")} className="flex text-[15px] font-medium">
                {locales.map((l) => (
                  <a
                    key={l}
                    href={`/${l}`}
                    hrefLang={l}
                    aria-current={l === locale ? "true" : undefined}
                    className="px-1.5 py-3 max-[359px]:px-1 underline-offset-3 hover:underline hover:decoration-accent hover:decoration-4 aria-[current]:font-extrabold"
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
            <Highlights view={view} day={day} showings={top} over={isToday && showings.length > 0 && showings.every((s) => missed(s, now))} onSelect={setFilmId} />
            {!empty && <Timetable {...shared} />}
          </div>
          <div className="lg:hidden">
            {!empty && <List {...shared} onNextDay={nextDay} />}
          </div>
          {empty && (
            <>
              <div className="py-8">
                <Empty onClear={clearFilters} />
              </div>
              <List {...shared} cinemas={incomplete} onNextDay={nextDay} />
            </>
          )}
        </main>
        <Footer cinemas={view.cinemas} updated={updated} onPrint={print} />
        {filmId && view.films[filmId] && (
          <FilmDialog view={view} filmId={filmId} now={now} shows={shows} onClear={clearFilters} onSelect={setFilmId} onClose={() => setFilmId(null)} />
        )}
      </div>
    </>
  );
}
