import { useTranslations } from "next-intl";
import type { PassId } from "@/cinemas";
import { AUDIO, noFilters, PASSES, showsCinema, SUBTITLES, type Filters } from "@/filters";
import type { CinemaView } from "@/view";
import { Dropdown, PASS_NAME, RareDot, Segments, Toggle, useDate } from "./ui";

const flip = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);

interface Props {
  cinemas: CinemaView[];
  filters: Filters;
  onChange: (filters: Filters) => void;
  showRelease: boolean;
}

export function FilterBar({ cinemas, filters, onChange, showRelease }: Props) {
  const t = useTranslations();
  const set = (change: Partial<Filters>) => onChange({ ...filters, ...change });
  const shown = cinemas.filter((c) => showsCinema(c, filters));
  return (
    <>
      {showRelease && (
        <Segments
          label={t("release.label")}
          value={filters.release}
          onChange={(release) => set({ release })}
          options={[
            { value: "all", label: t("release.all") },
            { value: "wide", label: t("release.wide") },
            {
              value: "rare",
              label: (
                <>
                  <RareDot />
                  {t("release.rare")}
                </>
              ),
            },
          ]}
        />
      )}
      <Dropdown label={t("cinemas.label")} count={shown.length < cinemas.length ? shown.length : null}>
        <div className="flex flex-wrap gap-2">
          <Toggle
            label={t("cinemas.all")}
            on={filters.hidden.length + filters.passes.length === 0}
            onChange={() => set({ hidden: noFilters.hidden, passes: noFilters.passes })}
          />
          {PASSES.map((id) => (
            <Toggle
              key={id}
              label={t("cinemas.accepts", { pass: PASS_NAME[id] })}
              on={filters.passes.includes(id)}
              onChange={() => set({ passes: flip(filters.passes, id) })}
            />
          ))}
        </div>
        <ul className="mt-3">
          {cinemas.map((c) => (
            <li key={c.id} className="flex gap-3 border-t border-line py-3">
              <input
                id={c.id}
                type="checkbox"
                className="mt-0.5 size-5 shrink-0 accent-ink"
                checked={!filters.hidden.includes(c.id)}
                onChange={() => set({ hidden: flip(filters.hidden, c.id) })}
              />
              <div className="grid gap-1 text-xs text-mute">
                <label htmlFor={c.id} className="text-sm font-semibold text-ink">
                  {c.name}
                </label>
                {c.source === "aggregator" && t("viaAggregator")}
                {PASSES.map((id) => (
                  <PassLine key={id} cinema={c} pass={id} />
                ))}
              </div>
            </li>
          ))}
        </ul>
      </Dropdown>
      <Dropdown label={t("version.label")} count={filters.audio.length + filters.subtitles.length || null}>
        <div className="grid gap-4">
          <Toggle
            label={t("version.any")}
            on={filters.audio.length + filters.subtitles.length === 0}
            onChange={() => set({ audio: noFilters.audio, subtitles: noFilters.subtitles })}
          />
          <fieldset className="flex flex-wrap gap-2">
            <legend className="mb-2 text-sm font-semibold">{t("version.audio")}</legend>
            {AUDIO.map((a) => (
              <Toggle key={a} label={t(`version.${a}`)} on={filters.audio.includes(a)} onChange={() => set({ audio: flip(filters.audio, a) })} />
            ))}
          </fieldset>
          <fieldset className="flex flex-wrap gap-2">
            <legend className="mb-2 text-sm font-semibold">{t("version.subtitles")}</legend>
            {SUBTITLES.map((l) => (
              <Toggle key={l} label={l.toUpperCase()} on={filters.subtitles.includes(l)} onChange={() => set({ subtitles: flip(filters.subtitles, l) })} />
            ))}
          </fieldset>
          <p className="text-xs text-mute">{t("version.unknownHidden")}</p>
        </div>
      </Dropdown>
    </>
  );
}

/** "Cineville accepted (on site only)", linked to its source. */
function PassLine({ cinema, pass }: { cinema: CinemaView; pass: PassId }) {
  const t = useTranslations();
  const date = useDate();
  const { status, conditions, sourceUrl, checkedOn } = cinema.passes[pass];
  return (
    <span>
      <a
        href={sourceUrl}
        target="_blank"
        rel="noreferrer"
        title={t("cinemas.source", { date: date(checkedOn, { day: "numeric", month: "long", year: "numeric" }) })}
        className={`underline decoration-line underline-offset-2 ${status === "accepted" ? "font-semibold text-ink" : ""}`}
      >
        {t(`pass.${status}`, { pass: PASS_NAME[pass] })}
      </a>
      {conditions.length > 0 && ` (${conditions.map((c) => t(`passConditions.${c}` as "passConditions.onSiteOnly")).join(", ")})`}
    </span>
  );
}

