# Movies in Brussels

The screenings of 12 Brussels cinemas in one timetable, in French, Dutch and English.

## Start

Needs Node 24 or later and pnpm.

```sh
cp .env.example .env   # then add a free TMDB key: posters, synopses and reliable film matching
pnpm install
pnpm collect           # reads every cinema, about a minute
pnpm start             # http://localhost:3000
```

Pages never contact the cinemas: run `pnpm collect` again for fresh screenings. With `pnpm dev`, a
"Refresh" button does the same, at most every 30 minutes.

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
| Flagey | its Ticketmatic shop; gives no version, so shown as original |
| CINEMATEK, Galeries, Nova, RITCS, Le Stockel | their websites |
| Vendôme | its website, over HTTP because its certificate has expired |
| Aventure, Kinepolis | **Cinebel, an aggregator**, because their own sites refuse automated visits. Cinebel allows personal use only: replace it before any public release. |

Every request goes through `src/http.ts`: known addresses only, robots.txt respected, one request at a
time per site, two seconds apart. A source that fails is tried again after one minute, then after three more. It does
not affect the others: its last known screenings stay, marked as not updated.

## Rules

- **Rare**: shown in one or two of the 12 cinemas over the 7 days. **Wide**: three or more
  (`WIDE_RELEASE_THRESHOLD`). A film showing only at UGC is wide, except the screenings UGC labels as
  special (Kult, previews and so on; "Family Selection" does not count).
- **Posters at the top**: up to six rare films still to come. Special screenings and films at least two
  years old come first, since a recent film may only look rare because its run is ending. Films under
  30 minutes are left out, and tomorrow's fill the gaps.
- **Version**: "dubbed" means the film was shot in another language, according to TMDB. Cinemas write
  "VF" on French films too; the app calls those the original version.
- **Same film**: matched through TMDB by title and director. Correct a wrong match in
  `config/film-overrides.json`: `{ "title": "Dune", "tmdbId": 438631 }`, or `"tmdbId": null` to keep an
  entry separate. Add `"lettering": false` when TMDB's title artwork is unusable.
- **Look**: each film takes its poster's main colour, and its own title artwork from TMDB in the page's
  language, else the film's, else English. `src/match/artwork.ts` picks the colour and refuses artwork
  that would be unreadable in a single ink; such titles are written in letters stretched to fit.
- **Day**: each day of the week has its colour, used as the page's accent.
- **Passes**: in `src/cinemas.ts`, with source and date checked.

## Code

`src/connectors` (one file per cinema) → `src/collect.ts` → `src/match` (film identity) → SQLite →
`src/queries.ts` → `src/view.ts` → `src/components`. Texts are in `messages`.

## Online

The website runs on Vercel and only reads a [Turso](https://turso.tech) database. Once a day,
`.github/workflows/collect.yml` runs `pnpm collect`, which creates the tables and fills them.

| Setting | Vercel | GitHub Actions secret |
|---|---|---|
| `DATABASE_URL` | `libsql://…` | same |
| `DATABASE_AUTH_TOKEN` | read-only token | read and write token |
| `TMDB_API_KEY` | not needed | yes |

Nova's site refuses GitHub's servers. About once a month, run `pnpm collect:nova` at home: it reads
the next 31 days into the online database, whose `DATABASE_URL` and `DATABASE_AUTH_TOKEN` (read and
write) it takes from a file named `.env.online`.

The site is for personal use, as Cinebel requires: search engines are asked not to list it.
GitHub stops scheduled runs after 60 days without a commit: start them again from the Actions page.
