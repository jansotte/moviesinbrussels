import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, type ReactNode } from "react";
import type { PassId, PassStatus } from "@/cinemas";
import { PASSES } from "@/filters";
import type { CinemaView, ShowingView } from "@/view";

export const PASS_NAME = { cineville: "Cineville", ugc_unlimited: "UGC Unlimited" };

export const REGION = { fr: "fr-BE", nl: "nl-BE", en: "en-GB" };

/** Formats a day or an instant the Belgian way, in the page's language. */
export function useDate() {
  const locale = REGION[useLocale()];
  return (date: string, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, { timeZone: "Europe/Brussels", ...options }).format(new Date(date));
}

/** Exclusive choice. */
export function Segments<T extends string>(props: {
  label: string;
  options: { value: T; label: ReactNode }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={props.label} className="flex max-w-full gap-0.5 overflow-x-auto rounded-xl bg-panel p-1">
      {props.options.map(({ value, label }) => (
        <button
          key={value}
          aria-pressed={value === props.value}
          onClick={() => props.onChange(value)}
          className="h-9 shrink-0 rounded-lg px-3 text-sm font-medium whitespace-nowrap aria-pressed:bg-ink aria-pressed:text-bg"
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export function Toggle(props: { label: ReactNode; on: boolean; onChange: () => void }) {
  return (
    <button
      aria-pressed={props.on}
      onClick={props.onChange}
      className="h-9 justify-self-start rounded-lg border border-line px-3 text-sm font-medium aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-bg"
    >
      {props.label}
    </button>
  );
}

/** 20 x 20. */
export const STAR = "M10 1.5l2.6 5.5 6 .8-4.4 4.2 1.1 6L10 15.1 4.7 18l1.1-6L1.4 7.8l6-.8z";

export const RareDot = () => <span aria-hidden className="mr-1.5 inline-block size-2 rounded-full bg-accent" />;

/** A button opening a panel; closes on Escape, or when a click or the focus goes elsewhere. */
export function Dropdown({ label, count, children }: { label: string; count: number | null; children: ReactNode }) {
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
  return (
    <details ref={ref} className="sm:relative">
      <summary
        className={`flex h-11 list-none items-center gap-2 rounded-lg border px-3 text-sm font-medium [&::-webkit-details-marker]:hidden ${count === null ? "border-line" : "border-ink"}`}
      >
        {label}
        {count !== null && <strong>{count}</strong>}
        <svg aria-hidden width="10" height="6" fill="none" stroke="currentColor" strokeWidth="1.5">
          <path d="M1 1l4 4 4-4" />
        </svg>
      </summary>
      <div className="absolute inset-x-4 z-20 mt-2 max-h-[70vh] overflow-y-auto rounded-xl border border-line bg-bg p-4 shadow-lg sm:inset-x-auto sm:left-0 sm:w-96">
        {children}
      </div>
    </details>
  );
}

/** The pass's logo, in colour when accepted and greyed out when not; "?" when unconfirmed. */
export function PassLogo({ pass, status }: { pass: PassId; status: PassStatus }) {
  const label = useTranslations("pass")(status, { pass: PASS_NAME[pass] });
  return (
    <span title={label} className="inline-flex shrink-0 items-center gap-0.5">
      {/* eslint-disable-next-line @next/next/no-img-element -- a 6 KB file */}
      <img
        src={`/passes/${pass === "cineville" ? "cineville" : "ugc-unlimited"}.png`}
        alt={label}
        className={`h-5 w-auto rounded ${status === "accepted" ? "" : "opacity-30 grayscale dark:opacity-50"}`}
      />
      {status === "unknown" && "?"}
    </span>
  );
}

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

