# Hanoi Ultimate Club

Season manager for the Hanoi Ultimate Club - King and Queen League (6v6 hat-format Ultimate Frisbee). Tracks players, weekly matchdays, per-match stats, leaderboard ranking, and a live offline-first event tracker.

## Stack

- Next.js 16 (App Router, standalone output)
- SQLite via `better-sqlite3`
- Tailwind CSS v4 with project `@theme` tokens
- Dexie (IndexedDB) for the offline live tracker
- Vitest for unit tests
- Vietnamese UI strings throughout

## Getting started

```bash
npm install
npm run dev
```

Open <http://localhost:3000>.

The dev server creates `data/huc.db` on first request and seeds it with demo data.

## Scripts

```bash
npm run dev          # dev server
npm run build        # production build (standalone)
npm start            # run built server
npm test             # vitest run
npm run test:watch   # vitest watch
npm run lint         # eslint
npm run icons        # regenerate PWA icons from public/assets/turtle-logo.svg
npm run seed:e2e     # wipe data/huc.db* and reseed a clean 5-week season
npm run migrate:dates # one-shot DB migration to DD/MM/YYYY date format
npx tsc --noEmit     # type-check only
```

`seed:e2e` is destructive — it deletes `data/huc.db`, `huc.db-wal`, `huc.db-shm` before reseeding. Use only against fixtures.

## Score formula

```
Score = PD/2 + G + A + B − (TA + D)/2 − STL + 2C
```

`C` is callahans. `PD` is point differential (team score minus opponent score). `STL` is subtracted on purpose. The canonical implementation lives in `lib/scoring.ts`.

## Data model

`seasons` → `matchdays` (week_number) → `matches` (games per week) → `player_match` (per-match stat counters). Schema in `lib/db.ts:initSchema`. MVP is derived on read, not stored. Team colours are stored as `'green' | 'red'` but rendered as `TURTLE` / `DRAGON` in the UI.

See `CLAUDE.md` and `AGENTS.md` for the full design notes (tiebreakers, status state machines, season config rules, offline-tracker internals).

## Admin portal

`/admin/*` is gated by `proxy.ts` (Next 16 renamed `middleware.ts`). Cookie `huc_admin=ok` required; password read from `ADMIN_PASSWORD` env (default `huc2026` — change for any non-local use). Login at `/admin/login`.

## Directory layout

```
app/              # Next.js App Router routes (public + /admin)
components/       # Shared React components
lib/              # DB, scoring, leaderboard, MVP, date helpers
lib/idb/          # Dexie schema + offline outbox
scripts/          # seed scripts
docs/superpowers/ # design specs + implementation plans
public/           # static assets, PWA icons, tracker service worker
```
