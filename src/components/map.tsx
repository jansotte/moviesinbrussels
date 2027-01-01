import { useTranslations } from "next-intl";
import { nextOnMap, showsCinema, type Filters } from "@/filters";
import type { CinemaView } from "@/view";

/** 20 x 20, fuller than the list's star, for the number; all of them fit on the map without touching. */
const STAR = "M10 1l3.2 4.6 5.4 1.6-3.4 4.5.1 5.6-5.3-1.8-5.3 1.8.1-5.6-3.4-4.5 5.4-1.6z";

/** On a simplified map, the inner ring road from gate to gate; the cinemas of the centre are spread out. Le Stockel is further east and Kinepolis further north. */
export const PLACES: Record<string, [number, number]> = {
  aventure: [185, 128],
  cinematek: [252, 204],
  flagey: [338, 384],
  galeries: [207, 176],
  kinepolis: [29, 82],
  nova: [238, 128],
  palace: [151, 168],
  ritcs: [136, 108],
  stockel: [344, 250],
  "ugc-de-brouckere": [190, 75],
  "ugc-toison-dor": [237, 277],
  vendome: [287, 262],
};

/** The map starts 12 below 0 and is 400 high. */
const TOP = 12;
const HEIGHT = 400;

/** The cinemas by their number in the list, favourites as stars. Hidden from screen readers and the keyboard: the list does the same. */
export function CinemaMap(props: { cinemas: CinemaView[]; filters: Filters; pointed: string | null; onPoint: (id: string | null) => void; onChange: (change: Partial<Filters>) => void; className: string }) {
  const { cinemas, filters, pointed, onPoint, onChange, className } = props;
  const t = useTranslations("map");
  return (
    <div aria-hidden className={`relative bg-panel font-semibold ${className}`}>
      <svg viewBox={`0 ${TOP} 372 ${HEIGHT}`} fill="none" className="block w-full text-sm text-mute">
        <path
          d="M150 30L231 55 288 77 311 123 309 173 292 227 260 260 207 290 163 320 127 323 83 183 76 127 103 83z"
          className="fill-[light-dark(#fff,#3a3633)]"
        />
        <path d="M-8 186L30 150 68 121 95 77 143 22 164-14" stroke="#8fc7ff" strokeWidth="13" />
        <path d="M328 215h34M353 207l10 8-10 8M60 98V66M52 75l8-10 8 10" stroke="var(--ink)" strokeWidth="2.5" />
        <g fill="currentColor">
          <text x="12" y="36">{t("north")}</text>
          <text x="12" y="53">{t("heysel")}</text>
          <text x="12" y="216">{t("canal")}</text>
          <text x="364" y="182" textAnchor="end">{t("further")}</text>
          <text x="364" y="199" textAnchor="end">{t("east")}</text>
        </g>
      </svg>
      {cinemas.map((c, i) => {
        const [x, y] = PLACES[c.id];
        const on = showsCinema(c, filters);
        const favourite = filters.favourites.includes(c.id);
        return (
          <button
            key={c.id}
            tabIndex={-1}
            title={c.name}
            onMouseEnter={() => onPoint(c.id)}
            onMouseLeave={() => onPoint(null)}
            onClick={() => onChange(nextOnMap(filters, c.id))}
            className={`${pointed === c.id ? "z-10 scale-140" : ""} absolute transition-transform grid size-7 -translate-1/2 place-items-center text-[13px] font-extrabold ${on ? "text-dark" : ""}`}
            style={{ left: `${(x / 372) * 100}%`, top: `${((y - TOP) / HEIGHT) * 100}%` }}
          >
            <svg
              viewBox="0 0 20 20"
              className={`absolute overflow-visible stroke-ink ${on ? "fill-accent" : "fill-bg"} ${favourite ? "-inset-[5px]" : "inset-px"}`}
            >
              {favourite ? <path d={STAR} strokeWidth="1.2" /> : <circle cx="10" cy="10" r="9" strokeWidth="1.8" />}
            </svg>
            <span className="relative">{i + 1}</span>
          </button>
        );
      })}
    </div>
  );
}
