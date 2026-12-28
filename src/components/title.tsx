import { useEffect, useRef } from "react";
import type { FilmView } from "@/view";

/** Narrowest, normal and widest letters used, in % of the font's normal width. */
const STRETCHES = [60, 100, 140];
/** Width of a text at each stretch, for a font size of 1 px. */
const measured = new Map<string, number[]>();

function measure(text: string, like: HTMLElement): number[] {
  const probe = document.createElement("span");
  probe.textContent = text;
  const { fontFamily, fontWeight } = getComputedStyle(like);
  Object.assign(probe.style, { position: "absolute", visibility: "hidden", whiteSpace: "nowrap", fontFamily, fontWeight, fontSize: "100px" });
  document.body.append(probe);
  const widths = STRETCHES.map((stretch) => {
    probe.style.fontStretch = `${stretch}%`;
    return probe.getBoundingClientRect().width / 100;
  });
  probe.remove();
  return widths;
}

/** Letters stretched to the width available: as large as `max`, never smaller than `min`, on two lines if needed. */
export function Stretched({ text, max, min }: { text: string; max: number; min: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const span = ref.current!;
    const fit = (available: number) => {
      if (!available) return; // Hidden.
      if (!measured.has(text)) measured.set(text, measure(text, span));
      const [narrow, normal, wide] = measured.get(text)!;
      const size = Math.max(min, Math.min(max, available / narrow));
      const goal = (available * 0.98) / size;
      const stretch = goal < normal ? 60 + (40 * (goal - narrow)) / (normal - narrow) : 100 + (40 * (goal - normal)) / (wide - normal);
      span.style.fontSize = `${size}px`;
      span.style.fontWeight = goal > narrow ? "" : "700"; // Letters this narrow would clog.
      span.style.fontStretch = `${Math.max(60, Math.min(140, stretch))}%`;
    };
    const observer = new ResizeObserver(([entry]) => fit(entry.contentRect.width));
    let mounted = true;
    // Measuring before the font arrives would give another font's widths.
    document.fonts.ready.then(() => mounted && observer.observe(span));
    return () => {
      mounted = false;
      observer.disconnect();
    };
  }, [text, max, min]);
  return (
    <span ref={ref} className="line-clamp-2 h-fit font-display leading-[1.1] font-[850]" style={{ fontSize: min, fontStretch: "60%" }}>
      {text}
    </span>
  );
}

interface Props {
  film: FilmView;
  /** Differs from the film's title when several films are shown together. */
  text?: string;
  /** Artwork: maximum height and area, in pixels. */
  height: number;
  area: number;
  /** Width in pixels, when it can be too small for the artwork. */
  width?: number;
  max: number;
  min: number;
  /** Written on the film's colour, on the page's background, or on the first in light mode and the second in dark mode. */
  on: "film" | "page" | "both";
}

/** The film's own title artwork in one ink, or stretched letters when there is none. */
export function Title({ film, text = film.title, height, area, width = Infinity, max, min, on }: Props) {
  const { lettering } = film;
  if (!lettering || text !== film.title || (height < 40 && lettering.ratio < 1.6) || width / lettering.ratio < 9) {
    return <Stretched text={text} max={max} min={min} />;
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
