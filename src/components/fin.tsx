import { useTranslations } from "next-intl";
import { dayColour } from "@/filters";
import { useDate } from "./ui";

/** "FIN" in letters stretched to its box, 100 high, or 100 wide when it stands upright. */
function Letters({ over, upright, className }: { over: boolean; upright?: boolean; className: string }) {
  const t = useTranslations();
  return (
    <svg
      role="img"
      aria-label={over ? t("dayOver") : undefined}
      aria-hidden={!over}
      viewBox={upright ? "0 0 100 400" : "0 0 400 100"}
      preserveAspectRatio="none"
      className={`w-full fill-accent font-display text-[136px] font-black font-stretch-[130%] ${className}`}
    >
      <text y="98" textLength="400" lengthAdjust="spacingAndGlyphs" transform={upright ? "translate(0 400) rotate(-90)" : undefined}>
        {t("fin")}
      </text>
    </svg>
  );
}

/** Between tonight's posters and tomorrow's. "FIN" is left out when tonight has screenings but no poster. */
export function FinStrip({ fin, over, tomorrow }: { fin: boolean; over: boolean; tomorrow: string }) {
  const t = useTranslations();
  return (
    <div className="relative w-21 shrink-0 bg-dark dark:bg-panel">
      <div className="absolute inset-0 flex flex-col items-center gap-4 px-3 py-3.5">
        {fin && <Letters over={over} upright className="min-h-0 flex-1" />}
        <strong
          className="mt-auto px-1.5 py-1 font-display text-[15px] font-[850] font-stretch-[76%] text-dark"
          style={{ background: dayColour(tomorrow) }}
        >
          {t("tomorrow")}
        </strong>
      </div>
    </div>
  );
}

/** After the last screening of the day's list. */
export function FinCard({ over, tomorrow, onNext }: { over: boolean; tomorrow: string; onNext: () => void }) {
  const t = useTranslations();
  const date = useDate();
  return (
    <div className="bg-dark px-4 py-4.5 dark:bg-panel">
      <Letters over={over} className="h-24" />
      <button
        onClick={onNext}
        className="mt-4 h-12 w-full font-display text-[17px] font-[850] text-dark focus-visible:outline-white"
        style={{ background: dayColour(tomorrow) }}
      >
        {t("seeDay", { day: date(tomorrow, { weekday: "long", day: "numeric" }) })}
      </button>
    </div>
  );
}
