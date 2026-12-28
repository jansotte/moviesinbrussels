import { useTranslations } from "next-intl";
import { clock, lanes } from "@/filters";
import type { CinemaView, ShowingView, View } from "@/view";
import { Passes, RareDot, useDate, useDescribe } from "./ui";

interface Props {
  view: View;
  day: string;
  cinemas: CinemaView[];
  showings: ShowingView[];
  /** Minutes since midnight, or null when another day is displayed. */
  now: number | null;
  onSelect: (filmId: string) => void;
}

const LANE = 34;
const titleOf = (s: ShowingView, films: View["films"]) => s.filmIds.map((id) => films[id].title).join(" + ");
const isRare = (s: ShowingView, films: View["films"]) => s.filmIds.some((id) => films[id].release === "rare");

export function useUpdated() {
  const t = useTranslations();
  const date = useDate();
  return (c: CinemaView) =>
    c.updatedAt
      ? t("updated", {
          when: date(c.updatedAt, { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" }),
        })
      : t("neverUpdated");
}

/** Cinemas as rows, hours as columns, blocks as long as the film. */
export function Timetable({ view, day, cinemas, showings, now, onSelect }: Props) {
  const t = useTranslations();
  const describe = useDescribe();
  const updated = useUpdated();
  const from = Math.floor(Math.min(...showings.map((s) => s.start), 720) / 60);
  const to = Math.ceil(Math.max(...showings.map((s) => s.end), 1380) / 60);
  const x = (minutes: number) => `${((minutes / 60 - from) / (to - from)) * 100}%`;
  const hours = Array.from({ length: to - from + 1 }, (_, i) => from + i);
  const nowVisible = now !== null && now >= from * 60 && now <= to * 60;

  if (cinemas.length === 0) return <p className="py-6 text-mute">{t("noMatch")}</p>;
  return (
    <div className="overflow-x-auto pr-4">
      <div className="min-w-[1000px]">
        <div aria-hidden className="relative ml-44 h-6 text-xs text-mute">
          {hours.map((h) => (
            <span key={h} className="absolute -translate-x-1/2" style={{ left: x(h * 60) }}>
              {h % 24}h
            </span>
          ))}
          {nowVisible && (
            <strong className="absolute -translate-x-1/2 rounded bg-accent px-1.5 text-bg" style={{ left: x(now) }}>
              {clock(now)}
            </strong>
          )}
        </div>
        {cinemas.map((c) => {
          const own = showings.filter((s) => s.cinemaId === c.id);
          const lane = lanes(own);
          const { status, partial } = c.days[day];
          return (
            <section key={c.id} aria-label={c.name} className="flex border-t border-line">
              <div className="sticky left-0 z-10 grid w-44 shrink-0 content-start gap-1 bg-bg py-3 pr-3">
                <h2 className="text-sm font-semibold">
                  <a href={c.website} target="_blank" rel="noreferrer" className="hover:underline">
                    {c.name}
                  </a>
                </h2>
                <Passes cinema={c} />
                <p className="text-xs text-mute">
                  {updated(c)}
                  {c.failing && <strong className="block text-accent">{t("failing")}</strong>}
                  {partial && <span className="block">{t("partial")}</span>}
                  {c.source === "aggregator" && <span className="block">{t("viaAggregator")}</span>}
                </p>
              </div>
              <div className="relative min-w-0 flex-1" style={{ minHeight: (Math.max(-1, ...lane) + 1) * LANE + 12 }}>
                {hours.map((h) => (
                  <span key={h} aria-hidden className="absolute inset-y-0 w-px bg-line" style={{ left: x(h * 60) }} />
                ))}
                {own.length === 0 && (
                  <p className="relative py-3 pl-2 text-sm">
                    <span className="bg-bg pr-2 text-mute">{status === "screenings" ? t("noMatch") : t(`status.${status}`)}</span>
                  </p>
                )}
                {own.map((s, i) => {
                  const title = titleOf(s, view.films);
                  const past = now !== null && s.start < now;
                  const rare = isRare(s, view.films);
                  const colour = past ? "bg-panel text-past-ink" : rare ? "border-l-3 border-accent bg-rare text-rare-ink" : "bg-block";
                  return (
                    <button
                      key={s.id}
                      title={`${clock(s.start)} ${title}\n${describe(s)}`}
                      onClick={() => onSelect(s.filmIds[0])}
                      className={`absolute h-[30px] overflow-hidden rounded-md px-1.5 text-left whitespace-nowrap text-xs hover:brightness-95 ${colour}`}
                      style={{ left: x(s.start), width: `calc(${x(s.end)} - ${x(s.start)} - 2px)`, top: lane[i] * LANE + 6 }}
                    >
                      <span className="font-semibold">{clock(s.start)}</span> {title}
                      {rare && <span className="sr-only"> ({t("release.rare")})</span>}
                    </button>
                  );
                })}
                {nowVisible && <span aria-hidden className="absolute inset-y-0 w-0.5 bg-accent" style={{ left: x(now) }} />}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

/** The same screenings by start time, for narrow screens. Past ones are left out. */
export function List({ view, day, cinemas, showings, now, onSelect }: Props) {
  const t = useTranslations();
  const describe = useDescribe();
  const updated = useUpdated();
  const cinemaOf = new Map(cinemas.map((c) => [c.id, c]));
  const upcoming = showings.filter((s) => now === null || s.start >= now).toSorted((a, b) => a.start - b.start);
  return (
    <>
      {cinemas.some((c) => c.failing) && (
        <p className="pb-3 text-sm text-mute">
          <strong className="text-accent">{t("failing")}</strong> {cinemas.filter((c) => c.failing).map((c) => c.name).join(", ")}
        </p>
      )}
      {upcoming.length === 0 && <p className="py-6 text-mute">{t("noMatch")}</p>}
      <ul>
        {upcoming.map((s) => (
          <li key={s.id} className="border-t border-line">
            <button onClick={() => onSelect(s.filmIds[0])} className="grid w-full grid-cols-[3.5rem_1fr] py-3 text-left">
              <strong className="font-semibold">{clock(s.start)}</strong>
              <span className="grid gap-0.5">
                <span className={`font-semibold ${isRare(s, view.films) ? "text-accent" : ""}`}>
                  {isRare(s, view.films) && <RareDot />}
                  {titleOf(s, view.films)}
                  {isRare(s, view.films) && <span className="sr-only"> ({t("release.rare")})</span>}
                </span>
                <span className="text-sm text-mute">
                  {cinemaOf.get(s.cinemaId)!.name} · {describe(s)}
                </span>
                <Passes cinema={cinemaOf.get(s.cinemaId)!} exceptions={s.passExceptions} />
              </span>
            </button>
          </li>
        ))}
      </ul>
      <ul className="mt-6 grid gap-2 border-t border-line pt-4 text-xs text-mute">
        {cinemas.map((c) => (
          <li key={c.id}>
            <strong className="text-ink">{c.name}</strong>{" "}
            {[
              c.days[day].status !== "screenings" && t(`status.${c.days[day].status}` as "status.none"),
              c.days[day].partial && t("partial"),
              c.failing && t("failing"),
              updated(c),
              c.source === "aggregator" && t("viaAggregator"),
            ]
              .filter(Boolean)
              .join(" · ")}
          </li>
        ))}
      </ul>
    </>
  );
}
