import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import type { PassId, PassStatus } from "@/cinemas";
import { dayColour, PASSES } from "@/filters";
import type { CinemaView, FilmView, ShowingView, View } from "@/view";

export const PASS_NAME = { cineville: "Cineville", ugc_unlimited: "UGC Unlimited" };

export const REGION = { fr: "fr-BE", nl: "nl-BE", en: "en-GB" };

/** Formats a day or an instant the Belgian way, in the page's language. */
export function useDate() {
  const locale = REGION[useLocale()];
  return (date: string, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, { timeZone: "Europe/Brussels", ...options }).format(new Date(date));
}

const TICKET = "M0 4h32v8a4 4 0 0 0 0 8v8H0v-8a4 4 0 0 0 0-8z";
const STUB = "M21 4h11v8a4 4 0 0 0 0 8v8H21z";

/** A ticket in the day's colour, its stub in the next day's; or dark with a white stub, to place on the day's colour. */
export const Ticket = ({ day, plain, className }: { day: string; plain?: boolean; className: string }) => (
  <svg aria-hidden viewBox="0 4 32 24" className={className}>
    <path d={TICKET} fill={plain ? "currentColor" : dayColour(day)} />
    <path d={STUB} fill={plain ? "#fff" : dayColour(day, 1)} />
  </svg>
);

/** The same ticket as the browser tab's icon. */
export function TabIcon({ day }: { day: string }) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path d="${TICKET}" fill="${dayColour(day)}"/><path d="${STUB}" fill="${dayColour(day, 1)}"/></svg>`;
  return <link rel="icon" type="image/svg+xml" href={`data:image/svg+xml,${encodeURIComponent(svg)}`} />;
}

/** The film's colour and the ink to write on it, as CSS variables. */
export const filmColours = (film: FilmView) =>
  ({ "--film": film.colour, "--on-film": film.ink === "dark" ? "#000" : "#fff" }) as CSSProperties;

/** 20 x 20. */
export const STAR = "M10 1.5l2.6 5.5 6 .8-4.4 4.2 1.1 6L10 15.1 4.7 18l1.1-6L1.4 7.8l6-.8z";

export function Poster({ src, className }: { src: string | null; className: string }) {
  if (!src) return null;
  // eslint-disable-next-line @next/next/no-img-element -- TMDB already serves the right size
  return <img src={src} alt="" loading="lazy" className={`shrink-0 object-cover ${className}`} />;
}

/** A button opening a panel; closes on Escape, or when a click or the focus goes elsewhere. */
export function Dropdown(props: { label: ReactNode; className: string; panel: string; onOpen?: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const close = (e: Event) => {
      const details = ref.current;
      if (!details?.open) return;
      const escaped = e instanceof KeyboardEvent;
      if (escaped ? e.key !== "Escape" : details.contains(e.target as Node)) return;
      details.open = false;
      if (escaped) details.querySelector("summary")?.focus();
    };
    const events = ["pointerdown", "focusin", "keydown"];
    events.forEach((name) => document.addEventListener(name, close));
    return () => events.forEach((name) => document.removeEventListener(name, close));
  }, []);
  const open = () => {
    if (!ref.current!.open) return;
    props.onOpen?.();
    // On a computer, keeps a wide panel inside the window.
    const panel = ref.current!.lastElementChild as HTMLElement;
    panel.style.setProperty("--shift", "0px");
    const { width, right } = panel.getBoundingClientRect();
    if (width < innerWidth) panel.style.setProperty("--shift", `${Math.min(0, innerWidth - 24 - right)}px`);
  };
  return (
    <details ref={ref} className="group min-w-0 lg:relative" onToggle={open}>
      <summary className={`flex h-11 list-none items-center group-open:bg-accent group-open:text-dark [&::-webkit-details-marker]:hidden ${props.className}`}>
        {props.label}
      </summary>
      {/* On a phone, everything under the header, 158 px high in app.tsx. */}
      <div
        className={`z-30 border-ink bg-bg text-ink max-lg:fixed max-lg:inset-x-0 max-lg:top-[158px] max-lg:bottom-0 max-lg:flex max-lg:flex-col max-lg:border-t-3 lg:absolute lg:top-[47px] lg:translate-x-(--shift) lg:max-h-[75vh] lg:overflow-y-auto lg:border-3 ${props.panel}`}
      >
        {props.children}
      </div>
    </details>
  );
}

/** The pass's logo, in colour when accepted and greyed out when not; "?" when unconfirmed. */
export function PassLogo({ pass, status }: { pass: PassId; status: PassStatus }) {
  const label = useTranslations("pass")(status, { pass: PASS_NAME[pass] });
  return (
    <span title={label} className="inline-flex shrink-0 items-center gap-0.5">
      <PassImage pass={pass} label={label} className={`h-5 ${status === "accepted" ? "" : "opacity-40 grayscale dark:opacity-50"}`} />
      {status === "unknown" && "?"}
    </span>
  );
}

export const PassImage = ({ pass, label, className }: { pass: PassId; label: string; className: string }) => (
  // eslint-disable-next-line @next/next/no-img-element -- a 6 KB file
  <img src={`/passes/${pass === "cineville" ? "cineville" : "ugc-unlimited"}.png`} alt={label} className={`w-auto rounded ${className}`} />
);

/** Both passes, always. */
export function Passes({ cinema, exceptions = [] }: { cinema: CinemaView; exceptions?: string[] }) {
  return (
    <span className="flex items-center gap-1.5">
      {PASSES.map((id) => (
        <PassLogo key={id} pass={id} status={exceptions.includes(id) ? "not_accepted" : cinema.passes[id].status} />
      ))}
    </span>
  );
}

export const titleOf = (s: ShowingView, films: View["films"]) => s.filmIds.map((id) => films[id].title).join(" + ");

/** "VO st FR/NL · Classics" */
export function useDescribe() {
  const t = useTranslations();
  return (s: ShowingView) => {
    const subtitles =
      s.subtitles?.length ? t("version.st", { languages: s.subtitles.join("/").toUpperCase() })
      : s.subtitles && s.audio !== "silent" ? t("version.none")
      : "";
    return [
      [t(`version.${s.audio}`), subtitles].filter(Boolean).join(" "),
      s.label,
      ...s.tags.map((tag) => t(`tag.${tag}` as "tag.event")),
    ].filter(Boolean).join(" · ");
  };
}
