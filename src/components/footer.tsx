import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { refresh } from "../../app/actions";
import type { CinemaView } from "@/view";

export function Footer({ cinemas, updated, onPrint }: { cinemas: CinemaView[]; updated?: string; onPrint: () => void }) {
  const t = useTranslations();
  return (
    <footer className="mt-auto pt-8 text-sm">
      <div className="grid gap-5.5 bg-accent px-4 pt-6 pb-3.5 text-dark transition-colors lg:gap-6.5 lg:px-6 lg:pt-7 lg:pb-4 [&_:focus-visible]:outline-dark">
        <nav
          aria-label={t("footer.cinemas")}
          className="grid grid-cols-2 gap-x-4 font-display text-base font-extrabold lg:flex lg:flex-wrap lg:gap-x-5.5 lg:gap-y-2 lg:text-lg"
        >
          {cinemas.map((c) => (
            <a key={c.id} href={c.website} target="_blank" rel="noreferrer" className="underline underline-offset-3 max-lg:py-2.5">
              {c.name}
            </a>
          ))}
        </nav>
        <div className="grid gap-3 leading-normal lg:grid-cols-3 lg:gap-9">
          <div>
            <p>{t("footer.about")}</p>
            <button
              onClick={onPrint}
              className="mt-2.5 flex h-11 items-center gap-2.5 bg-dark px-3.5 font-display text-[15px] font-extrabold text-white"
            >
              <svg aria-hidden width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M4 6V1h9v5M4 12H1V6h15v6h-3M4 10h9v6H4z" />
              </svg>
              {t("print.button")}
            </button>
          </div>
          <div>
            <p>{t("footer.times")}</p>
            <p className="xl:hidden">{updated}</p>
            {process.env.NODE_ENV === "development" && <Refresh />}
          </div>
          <p>{t("footer.privacy")}</p>
        </div>
        <Wordmark className="lg:hidden" lines={["Movies in", "Brussels"]} width={358} size={62} />
        <Wordmark className="max-lg:hidden" lines={["Movies in Brussels"]} width={1312} size={134} />
      </div>
      <a
        href="https://www.themoviedb.org/"
        target="_blank"
        rel="noreferrer"
        className="flex gap-x-2.5 gap-y-2 bg-dark px-4 pt-3.5 pb-4.5 text-[13px] text-[#cfc9bf] focus-visible:-outline-offset-4 focus-visible:outline-white max-lg:flex-col lg:items-center lg:px-6 lg:pt-3 lg:pb-3.5"
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- a small SVG */}
        <img src="/tmdb.svg" alt="" className="h-3 self-start lg:self-center" />
        {t("tmdb")}
      </a>
    </footer>
  );
}

/** The name, stretched to the full width. */
export function Wordmark({ lines, width, size, className }: { lines: string[]; width: number; size: number; className: string }) {
  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${width} ${size * (0.94 * lines.length - 0.1)}`}
      className={`h-auto w-full fill-current font-display font-black font-stretch-[150%] ${className}`}
    >
      {lines.map((line, i) => (
        <text key={line} y={size * (0.78 + 0.94 * i)} fontSize={size} textLength={width} lengthAdjust="spacingAndGlyphs">
          {line}
        </text>
      ))}
    </svg>
  );
}

function Refresh() {
  const t = useTranslations();
  const [refreshing, startRefresh] = useTransition();
  const [fresh, setFresh] = useState(false);
  return (
    <>
      <button
        disabled={refreshing}
        onClick={() => startRefresh(async () => setFresh(!(await refresh())))}
        className="mr-3 h-9 font-semibold underline disabled:opacity-60"
      >
        {t(refreshing ? "refreshing" : "refresh")}
      </button>
      <span role="status">{fresh && !refreshing && t("tooRecent")}</span>
    </>
  );
}
