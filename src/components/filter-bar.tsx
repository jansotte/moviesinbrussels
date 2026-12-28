import { useTranslations } from "next-intl";
import type { PassId } from "@/cinemas";
import { AUDIO, noFilters, PASSES, showsCinema, SUBTITLES, type Filters } from "@/filters";
import type { CinemaView } from "@/view";
import { Dropdown, PASS_NAME, PassLogo, RareDot, Segments, STAR, Toggle, useDate } from "./ui";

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
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <label htmlFor={c.id} className="text-sm font-semibold">
                    {c.name}
                  </label>
                  {PASSES.map((id) => (
                    <PassSource key={id} cinema={c} pass={id} />
                  ))}
                  <Favourite cinema={c} favourites={filters.favourites} onChange={(favourites) => set({ favourites })} />
                </div>
                <Conditions cinema={c} />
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

/** The pass's logo, linked to its source. */
function PassSource({ cinema, pass }: { cinema: CinemaView; pass: PassId }) {
  const t = useTranslations("cinemas");
  const date = useDate();
  const { status, sourceUrl, checkedOn } = cinema.passes[pass];
  return (
    <a
      href={sourceUrl}
      target="_blank"
      rel="noreferrer"
      className="flex shrink-0"
      title={t("source", { date: date(checkedOn, { day: "numeric", month: "long", year: "numeric" }) })}
    >
      <PassLogo pass={pass} status={status} />
    </a>
  );
}

function Conditions({ cinema }: { cinema: CinemaView }) {
  const t = useTranslations("passConditions");
  const conditions = PASSES.flatMap((id) => cinema.passes[id].conditions);
  if (conditions.length === 0) return null;
  return <p className="mt-1 text-xs text-mute first-letter:uppercase">{conditions.map((c) => t(c as "onSiteOnly")).join(", ")}</p>;
}

/** A star that puts the cinema first, and an arrow to move it up among the favourites. */
function Favourite(props: { cinema: CinemaView; favourites: string[]; onChange: (favourites: string[]) => void }) {
  const { cinema, favourites, onChange } = props;
  const t = useTranslations("cinemas");
  const position = favourites.indexOf(cinema.id);
  const change = (button: HTMLElement, next: string[]) => {
    onChange(next);
    requestAnimationFrame(() => button.focus()); // The browser drops the focus of a row that moves.
  };
  const look = "grid size-9 shrink-0 place-items-center rounded-lg hover:bg-panel";
  return (
    <span className="-my-2 ml-auto flex">
      {position > 0 && (
        <button
          aria-label={t("moveUp", { cinema: cinema.name })}
          onClick={(e) => change(e.currentTarget, favourites.with(position, favourites[position - 1]).with(position - 1, cinema.id))}
          className={look}
        >
          <svg aria-hidden width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M7 13V1.5M2 6.5l5-5 5 5" />
          </svg>
        </button>
      )}
      <button
        aria-label={t("favourite", { cinema: cinema.name })}
        aria-pressed={position >= 0}
        onClick={(e) => change(e.currentTarget, flip(favourites, cinema.id))}
        className={look}
      >
        <svg aria-hidden width="20" height="20" stroke="currentColor" strokeWidth="1.3" fill={position < 0 ? "none" : "currentColor"}>
          <path d={STAR} />
        </svg>
      </button>
    </span>
  );
}
