# Movies in Brussels

The screenings of 11 Brussels cinemas in one timetable, in French, Dutch and English.

## Start

Needs Node 24 or later and pnpm.

```sh
cp .env.example .env   # then add a free TMDB key: posters, synopses and reliable film matching
pnpm install
pnpm start             # http://localhost:3000
```

The first start collects every cinema before the page opens, which takes about a minute. While the
app runs, it updates itself when the programme is more than six hours old. "Refresh" updates it
sooner, at most every 30 minutes. Pages never contact the cinemas.

| Command | |
|---|---|
| `pnpm dev` | development server |
| `pnpm collect` | collect now |
| `pnpm test`, `pnpm typecheck`, `pnpm lint` | checks |
| `pnpm db:generate` | new migration after a change in `src/db/schema.ts` |

## Sources

| Cinema | Source |
|---|---|
| UGC Toison d'Or, UGC De Brouckère | ugc.be, showtimes by day |
| Palace | cinema-palace.be, JSON containing HTML |
| Flagey | its Ticketmatic shop; gives no version |
| CINEMATEK, Galeries, Nova, RITCS, Le Stockel | their websites |
| Vendôme | its website, over HTTP because its certificate has expired |
| Aventure | **Cinebel, an aggregator**, because Aventure's robots.txt excludes its programme. Cinebel allows personal use only: replace it before any public release. |

Every request goes through `src/http.ts`: known addresses only, robots.txt respected, one request at a
time per site, two seconds apart. A source that fails does not affect the others: its last known
screenings stay, marked as not updated.

## Rules

- **Rare**: shown in one or two of the 11 cinemas over the 7 days. **Wide**: three or more
  (`WIDE_RELEASE_THRESHOLD`). A film showing only at UGC is wide, except the screenings UGC labels as
  special (Kult, previews and so on; "Family Selection" does not count).
- **Daily picks**: the day's rare screenings.
- **Version**: "dubbed" means the film was shot in another language, according to TMDB. Cinemas write
  "VF" on French films too; the app calls those the original version.
- **Same film**: matched through TMDB by title and director. Correct a wrong match in
  `config/film-overrides.json`: `{ "title": "Dune", "tmdbId": 438631 }`, or `"tmdbId": null` to keep an
  entry separate.
- **Passes**: in `src/cinemas.ts`, with source and date checked.

## Code

`src/connectors` (one file per cinema) → `src/collect.ts` → `src/match` (film identity) → SQLite →
`src/queries.ts` → `src/view.ts` → `src/components`. Texts are in `messages`.

To host it, set `DATABASE_URL` and `DATABASE_AUTH_TOKEN` to a hosted libSQL database. On a host without
a permanent server, run `pnpm collect` on a schedule instead of relying on the built-in update.
