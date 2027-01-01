import type { FilmView } from "@/view";

interface Props {
  film: FilmView;
  /** Differs from the film's title when several films are shown together. */
  text?: string;
  /** Artwork: maximum height and area, in pixels. */
  height: number;
  area: number;
  /** Size of the text when there is no artwork. */
  size: string;
  /** Written on the film's colour, on the page's background, or on the first in light mode and the second in dark mode. */
  on: "film" | "page" | "both";
}

/** The film's own title artwork in one ink, or plain text when there is none. */
export function Title({ film, text = film.title, height, area, size, on }: Props) {
  const { lettering } = film;
  if (!lettering || text !== film.title || (height < 40 && lettering.ratio < 1.6)) {
    return <span className={`line-clamp-2 font-semibold ${size}`}>{text}</span>;
  }
  const ink = `${on === "page" || film.ink === "dark" ? "ink-dark" : "ink-light"} ${on === "film" ? "" : "dark:ink-light"}`;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- TMDB already serves the right size
    <img
      src={lettering.src}
      alt={text}
      loading="lazy"
      className={`block max-w-full ${ink}`}
      style={{ width: Math.min(height, Math.sqrt(area / lettering.ratio)) * lettering.ratio, aspectRatio: lettering.ratio }}
    />
  );
}
