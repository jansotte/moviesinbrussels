import { useTranslations } from "next-intl";
import { clock, dayColour, isOnlyOne } from "@/filters";
import { Fragment } from "react";
import type { ShowingView, View } from "@/view";
import { FinStrip } from "./fin";
import { filmColours, Poster, titleOf } from "./ui";

/** The posters at the top of the page; nothing when there are too few to fill a row. */
export function Highlights(props: { view: View; day: string; showings: ShowingView[]; over: boolean; onSelect: (filmId: string) => void }) {
  const { view, day, showings, over, onSelect } = props;
  const t = useTranslations();
  if (showings.length < 3) return null;
  return (
    <section aria-label={t("highlights")} className="flex">
      {showings.map((s, i) => {
        const film = view.films[s.filmIds[0]];
        const cinema = view.cinemas.find((c) => c.id === s.cinemaId)!.name;
        const tomorrow = s.day !== day && t("tomorrow");
        const label = s.tags.includes("preview") ? t("tag.preview") : isOnlyOne(s, view) && t("onlyOne");
        return (
          <Fragment key={s.id}>
            {tomorrow && showings[i - 1]?.day !== s.day && <FinStrip fin={i > 0 || over} over={over} tomorrow={s.day} />}
            <button
              aria-label={[titleOf(s, view.films), label, tomorrow, clock(s.start), cinema].filter(Boolean).join(", ")}
              onClick={() => onSelect(film.id)}
              className="relative min-w-0 flex-1 bg-(--film) text-left text-(--on-film) focus-visible:z-10"
              style={filmColours(film)}
            >
              <Poster src={film.poster} className="aspect-[227/300] max-h-[380px] w-full object-[50%_30%]" />
              {label && (
                <span className="absolute top-0 left-0 px-3 py-1.5 font-display font-extrabold font-stretch-[84%] text-dark" style={{ background: dayColour(s.day) }}>
                  {label}
                </span>
              )}
              <span className="flex items-baseline justify-between gap-2 px-3.5 pt-2.5 pb-3">
                <strong className="text-3xl leading-none font-[850] font-stretch-[80%]">{clock(s.start)}</strong>
                <span className="truncate text-[15px] font-semibold max-xl:font-stretch-[85%]">{cinema}</span>
              </span>
            </button>
          </Fragment>
        );
      })}
    </section>
  );
}
