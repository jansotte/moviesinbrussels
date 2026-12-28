import { useTranslations } from "next-intl";
import { showsCinema, type Filters } from "@/filters";
import type { CinemaView } from "@/view";

/** On a simplified map of 372 x 420, the inner ring road in its middle. Le Stockel is further east. */
export const PLACES: Record<string, [number, number]> = {
  aventure: [188, 131],
  cinematek: [245, 199],
  flagey: [338, 389],
  galeries: [207, 158],
  nova: [230, 138],
  palace: [158, 157],
  ritcs: [138, 110],
  stockel: [344, 250],
  "ugc-de-brouckere": [187, 98],
  "ugc-toison-dor": [245, 274],
  vendome: [283, 266],
};

/** The cinemas by their number in the list. Hidden from screen readers and the keyboard: the list does the same. */
export function CinemaMap(props: { cinemas: CinemaView[]; filters: Filters; onFlip: (id: string) => void; className: string }) {
  const { cinemas, filters, onFlip, className } = props;
  const t = useTranslations("map");
  return (
    <div aria-hidden className={`relative bg-panel font-sans font-semibold font-stretch-100% ${className}`}>
      <svg viewBox="0 0 372 420" fill="none" className="block w-full text-sm text-mute">
        <path
          d="M65 296L80 198 87 120 148 48 236 53 285 66 312 120 315 173 289 234 262 258 224 286 129 324z"
          className="fill-[light-dark(#fff,#3a3633)]"
        />
        <path d="M-8 372L62 198 80 118 138 46 152-12" stroke="#8fc7ff" strokeWidth="13" />
        <path d="M318 278h34M343 270l10 8-10 8" stroke="var(--ink)" strokeWidth="2.5" />
        <g fill="currentColor">
          <text x="12" y="196">{t("canal")}</text>
          <text x="362" y="304" textAnchor="end">{t("east")}</text>
        </g>
      </svg>
      {cinemas.map((c, i) => {
        const [x, y] = PLACES[c.id];
        const on = showsCinema(c, filters);
        return (
          <button
            key={c.id}
            tabIndex={-1}
            title={c.name}
            disabled={!on && !filters.hidden.includes(c.id)}
            onClick={() => onFlip(c.id)}
            className={`absolute grid size-7 -translate-1/2 place-items-center rounded-full border-[2.5px] border-ink text-sm font-extrabold ${on ? "bg-accent text-dark" : "bg-bg"}`}
            style={{ left: `${(x / 372) * 100}%`, top: `${(y / 420) * 100}%` }}
          >
            {i + 1}
          </button>
        );
      })}
    </div>
  );
}
