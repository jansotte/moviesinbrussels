import { useTranslations } from "next-intl";
import { clock } from "@/filters";
import type { ShowingView, View } from "@/view";
import { dayColour, filmColours, Poster, titleOf } from "./ui";

/** The posters at the top of the page; nothing when there are too few to fill a row. */
export function Highlights(props: { view: View; day: string; showings: ShowingView[]; onSelect: (filmId: string) => void }) {
  const { view, day, showings, onSelect } = props;
  const t = useTranslations();
  if (showings.length < 3) return null;
  return (
    <section aria-label={t("highlights")} className="grid auto-cols-fr grid-flow-col">
      {showings.map((s) => {
        const film = view.films[s.filmIds[0]];
        const cinema = view.cinemas.find((c) => c.id === s.cinemaId)!.name;
        const tomorrow = s.day !== day && t("tomorrow");
        return (
          <button
            key={s.id}
            aria-label={[titleOf(s, view.films), tomorrow, clock(s.start), cinema].filter(Boolean).join(", ")}
            onClick={() => onSelect(film.id)}
            className="relative min-w-0 bg-(--film) text-left text-(--on-film) focus-visible:z-10"
            style={filmColours(film)}
          >
            <Poster src={film.poster} className="aspect-[227/300] max-h-[380px] w-full object-[50%_30%]" />
            {tomorrow && (
              <span className="absolute top-0 left-0 px-3 py-1 font-display font-extrabold text-dark" style={{ background: dayColour(s.day) }}>
                {tomorrow}
              </span>
            )}
            <span className="flex items-baseline justify-between gap-2 px-3.5 pt-2.5 pb-3">
              <strong className="text-3xl leading-none font-[850] font-stretch-[80%]">{clock(s.start)}</strong>
              <span className="truncate text-[15px] font-semibold max-xl:font-stretch-[85%]">{cinema}</span>
            </span>
          </button>
        );
      })}
    </section>
  );
}
