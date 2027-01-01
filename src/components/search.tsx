import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { missed } from "@/filters";
import { normaliseTitle } from "@/match/normalise";
import type { View } from "@/view";
import { Title } from "./title";
import { Dropdown, filmColours, Poster } from "./ui";

/** Films still to come this week, listed while typing, whatever the active filters. */
export function Search({ view, now, onSelect }: { view: View; now: number; onSelect: (filmId: string) => void }) {
  const t = useTranslations();
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const words = query.trim() ? normaliseTitle(query).split(" ") : [];
  const coming = new Set(view.showings.filter((s) => s.day !== view.days[0] || !missed(s, now)).flatMap((s) => s.filmIds));
  const found = Object.values(view.films)
    .filter((f) => coming.has(f.id) && words.every((w) => ` ${f.search}`.includes(` ${w}`)))
    .sort((a, b) => a.title.localeCompare(b.title));
  return (
    <Dropdown
      className="w-11 justify-center"
      panel="right-0 px-4 py-3.5 lg:w-[360px]"
      onOpen={() => input.current?.focus()}
      label={
        <svg role="img" aria-label={t("search")} width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.4">
          <circle cx="8.5" cy="8.5" r="6" />
          <path d="M13 13l5.5 5.5" />
        </svg>
      }
    >
      <input
        ref={input}
        type="search"
        aria-label={t("search")}
        placeholder={t("search")}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        className="h-11 w-full shrink-0 rounded-none border-b-3 border-ink bg-transparent text-base font-semibold outline-none placeholder:text-mute [&::-webkit-search-cancel-button]:hidden"
      />
      {words.length > 0 && (
        <div className="mt-2.5 grid content-start gap-0.5 overflow-y-auto max-lg:min-h-0 max-lg:flex-1">
          {found.length === 0 && (
            <p role="status" className="py-2 text-mute">
              {t("noMatch")}
            </p>
          )}
          {found.map((f) => (
            <button
              key={f.id}
              onClick={(e) => {
                // Where the focus returns when the film closes.
                e.currentTarget.closest("details")!.querySelector("summary")!.focus();
                onSelect(f.id);
              }}
              className="flex min-h-19 w-full items-center gap-3 bg-(--film) pr-3 text-left text-sm font-medium text-(--on-film) focus-visible:-outline-offset-3 focus-visible:outline-current"
              style={filmColours(f)}
            >
              <Poster src={f.thumbnail} className="h-19 w-13" />
              <span className={`grid min-w-0 flex-1 gap-1 py-1 ${f.thumbnail ? "" : "pl-3"}`}>
                <Title film={f} height={36} area={4200} size="text-[17px] leading-[1.2]" on="film" />
                <span className="truncate">{[f.directors.join(", "), f.year].filter(Boolean).join(", ")}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </Dropdown>
  );
}
