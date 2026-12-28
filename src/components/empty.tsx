import { useTranslations } from "next-intl";

/** A row of empty seats when the filters leave nothing. */
export function Empty({ onClear }: { onClear: () => void }) {
  const t = useTranslations();
  return (
    <div className="grid justify-items-center gap-5 px-6 py-15 text-center">
      <svg aria-hidden viewBox="-6 0 492 76" fill="currentColor" className="w-full max-w-[500px]">
        {[0, 1, 2, 3, 4, 5, 6].map((n) => (
          <path
            key={n}
            transform={`translate(${n * 70})`}
            className={n === 4 ? "fill-accent" : ""}
            d="M8 0h44a8 8 0 0 1 8 8v20h-6v24H6V28H0V8a8 8 0 0 1 8-8zM-6 31h9v24h54V31h9v43H-6z"
          />
        ))}
      </svg>
      <p className="font-display text-[27px] leading-[1.1] font-[850]">{t("empty")}</p>
      <button onClick={onClear} className="h-11.5 bg-accent px-5 font-display font-extrabold text-dark">
        {t("clearFilters")}
      </button>
    </div>
  );
}
