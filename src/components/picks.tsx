import { useTranslations } from "next-intl";
import { clock } from "@/filters";
import type { CinemaView, ShowingView, View } from "@/view";
import { Passes, useDescribe } from "./ui";

export function Poster({ src, className }: { src: string | null; className: string }) {
  if (!src) return null;
  // eslint-disable-next-line @next/next/no-img-element -- TMDB already serves the right size
  return <img src={src} alt="" loading="lazy" className={`aspect-2/3 shrink-0 self-start bg-block object-cover ${className}`} />;
}

interface Props {
  view: View;
  cinemas: CinemaView[];
  showings: ShowingView[];
  now: number | null;
  onSelect: (filmId: string) => void;
}

/** The day's rare screenings still to come, by cinema. */
export function Picks({ view, cinemas, showings, now, onSelect }: Props) {
  const t = useTranslations();
  const describe = useDescribe();
  const picks = showings.filter((s) => s.release === "rare" && (now === null || s.start >= now));
  if (picks.length === 0) return <p className="py-6 text-mute">{t("noMatch")}</p>;
  return (
    <div className="grid gap-x-10 md:grid-cols-2 xl:grid-cols-3">
      {cinemas.map((c) => {
        const programmes = Map.groupBy(picks.filter((s) => s.cinemaId === c.id), (s) => `${s.filmIds} ${describe(s)} ${s.passExceptions}`);
        return programmes.size === 0 ? null : (
          <section key={c.id} className="border-t border-line py-4">
            <div className="flex items-baseline justify-between">
              <h2 className="font-bold">{c.name}</h2>
              <Passes cinema={c} />
            </div>
            {[...programmes].map(([key, group]) => {
              const films = group[0].filmIds.map((id) => view.films[id]);
              const [film] = films;
              return (
                <button key={key} onClick={() => onSelect(film.id)} className="mt-4 flex w-full gap-3 text-left">
                  <Poster src={film.poster} className="w-19 rounded-md" />
                  <span className="grid content-start gap-1 text-sm text-mute">
                    <strong className="line-clamp-3 text-lg leading-tight font-semibold text-ink">{films.map((f) => f.title).join(" + ")}</strong>
                    {films.length === 1 && <span>{[film.directors.join(", "), film.year].filter(Boolean).join(", ")}</span>}
                    <span>{describe(group[0])}</span>
                    {group[0].passExceptions.length > 0 && <Passes cinema={c} exceptions={group[0].passExceptions} />}
                    <strong className="text-lg text-accent">{group.map((s) => clock(s.start)).join("  ")}</strong>
                  </span>
                </button>
              );
            })}
          </section>
        );
      })}
    </div>
  );
}
