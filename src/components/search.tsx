import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { normaliseTitle } from "@/match/normalise";
import type { View } from "@/view";
import { Poster } from "./picks";

/** Films still to come this week, listed while typing, whatever the active filters. */
export function Search({ view, now, onSelect }: { view: View; now: number; onSelect: (filmId: string) => void }) {
  const t = useTranslations();
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const words = query.trim() ? normaliseTitle(query).split(" ") : [];
  const coming = new Set(view.showings.filter((s) => s.day !== view.days[0] || s.start >= now).flatMap((s) => s.filmIds));
  const found = Object.values(view.films)
    .filter((f) => coming.has(f.id) && words.every((w) => ` ${f.search}`.includes(` ${w}`)))
    .sort((a, b) => a.title.localeCompare(b.title));
  return (
    <search
      className="relative w-full lg:ml-auto lg:w-72"
      onFocus={() => setOpen(true)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}
      onKeyDown={(e) => e.key === "Escape" && setQuery("")}
    >
      <input
        ref={input}
        type="search"
        aria-label={t("search")}
        placeholder={t("search")}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        className="h-11 w-full rounded-lg border border-line bg-bg px-3 text-base placeholder:text-mute lg:text-sm"
      />
      {open && words.length > 0 && (
        // Keeps the focus in the field, so that a click does not close the list first.
        <div
          onMouseDown={(e) => e.preventDefault()}
          className="absolute inset-x-0 z-30 mt-2 max-h-80 overflow-y-auto rounded-xl border border-line bg-bg p-1 shadow-lg"
        >
          {found.length === 0 && (
            <p role="status" className="p-3 text-sm text-mute">
              {t("noMatch")}
            </p>
          )}
          {found.map((f) => (
            <button
              key={f.id}
              onClick={() => {
                input.current?.focus(); // Where the focus returns when the film closes.
                onSelect(f.id);
              }}
              className="flex w-full items-center gap-3 rounded-lg p-2 text-left text-sm hover:bg-panel"
            >
              <span className="h-15 w-10 shrink-0 overflow-hidden rounded bg-block">
                <Poster src={f.poster} className="w-full" />
              </span>
              <span className="grid">
                <span className="font-semibold">{f.title}</span>
                <span className="text-xs text-mute">{[f.directors.join(", "), f.year].filter(Boolean).join(", ")}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </search>
  );
}
