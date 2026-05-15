# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Project

HUC Mini League — Hanoi Ultimate Club 5v5 hat-format Ultimate Frisbee league manager. Next.js 16 + SQLite (better-sqlite3) + Tailwind v4. Vietnamese UI strings.

## Commands

```bash
npm run dev              # dev server (Turbopack)
npm run build            # production build (standalone output)
npm start                # run built server
npm test                 # vitest run
npm run test:watch       # vitest watch
npm run lint             # eslint
npm run icons            # regenerate PWA icons from public/assets/turtle-logo.svg
npx tsc --noEmit         # type check only
```

Test single file: `npm test -- lib/__tests__/scoring.test.ts`. Test single name: `npm test -- -t "name pattern"`.

Docker: `ADMIN_PASSWORD=yourpass docker compose up --build`. Data persists in named volume `huc-data` → `/app/data/huc.db`.

Commits in this repo must pass `-c commit.gpgsign=false` to `git commit` due to local signing server misconfig.

## Score formula (load-bearing)

`Score = PD/2 + G + A + B − (TA + D)/2 − STL`

- `PD` = team_score − opp_score, summed across matches for season totals
- `computeScore(StatRow)` uses pre-aggregated `pd` (season view)
- `computeMatchScore(MatchStatRow)` computes PD inline from per-match `team_score`/`opp_score`
- Both functions in `lib/scoring.ts`. Equivalent at the sum level.

Leaderboard tiebreaker chain: **Score → PP → G → A → B → Female-before-Male**. Implemented in `lib/leaderboard.ts:sortLeaderboard`.

## Data model

`seasons` → `matchdays` (1:N) → `matches` (1:N, typically 2 per matchday) → `player_match` (M:N players × matches).

Each matchday has multiple matches (hat reshuffle support — teams can differ between matches). `player_match` joins per match with `team` ('green'|'red'), per-match stat counters (g, a, b, ta, d, stl, pp), no MVP field. MVP is **derived on read** by `deriveMatchMvp` (`lib/mvp.ts`), not stored — top match score across both teams, tiebroken via same chain as leaderboard. Avoids stat-edit desync.

Stat field `ta` (throwaways) replaced earlier `t`. CSV uploads accept either via `app/api/upload/parse/route.ts` for legacy compat.

**Status state machines** (`status` is source of truth; datetimes display-only):
- Matchday: `upcoming | completed | postponed | cancelled`
- Match: `upcoming | completed | cancelled`
- Cancelling a matchday cascades to its matches (transactional, `updateMatchdayStatus`).

**End-of-season awards** at archive time: `seasons.king_player_id` (top-Score male) and `seasons.queen_player_id` (top-Score female) get snapshotted. Active season computes live.

Schema lives in `lib/db.ts:initSchema`. DB at `data/huc.db`. Seed via `seedIfEmpty()` from `lib/seed.ts` invoked on first page load.

## Auth (admin portal)

- `app/admin/*` gated by `proxy.ts` (Next 16 renamed `middleware` → `proxy`). Cookie `huc_admin=ok` required.
- Password from `ADMIN_PASSWORD` env (default `huc2026` — change for prod).
- `lib/auth.ts` exposes `getSession()`, `requireAdmin()`, `checkPassword()`.
- Login at `/admin/login` → POST `/api/auth/login` sets the cookie.

## Styling

Tailwind v4 with `@theme` block in `app/globals.css` registers project tokens. Use `bg-green-500`, `text-ink-900`, `font-display`, `md:flex-row` etc. — they resolve to project palette and `--breakpoint-md: 48rem` (768px, the only custom breakpoint).

Two-tier responsive: mobile-first, `md:` = desktop. Public uses `BottomTabBar` mobile-only + collapsed `NavBar` (logo+season label). Admin uses `AdminShell` that widens from 480px → 1080px on desktop.

**Anti-pattern**: do NOT combine `style={{ all: 'unset' }}` with a styling `className`. Inline `style` outranks utilities — `all: unset` wipes everything the className was supposed to apply. If a `<button>` needs a CSS reset, rely on Tailwind v4 Preflight (handles most UA defaults) and add `border-0 bg-transparent p-0 outline-none` to className if anything bleeds through.

Tooltips on the leaderboard's column headers use `position: fixed` + JS-computed coords (`getBoundingClientRect`) to escape the right pane's `overflow-x-auto` (which clips both axes per spec).

## Leaderboard layout

`components/Leaderboard.tsx` splits into two static panes joined by a single border:
- Left pane: rank / ± / name / score (statically positioned, no `sticky`)
- Right pane: `overflow-x-auto` containing G/A/B/D/TA/STL/PP

Row alignment maintained via fixed `height: 64px` per body row + `height: 44px` per header. Earlier sticky-column-in-grid approach was abandoned for jank reasons.

## Next.js 16 specifics

- `proxy.ts` not `middleware.ts`. Export named function `proxy`.
- Page route params are `Promise<...>` — `async function PlayerPage({ params }: { params: Promise<{ id: string }> })` then `const { id } = await params`.
- Metadata + Viewport are separate exports. `themeColor` goes on `viewport`, not `metadata`.
- Standalone build: `output: "standalone"` in `next.config.ts`. `outputFileTracingIncludes` keeps the `better-sqlite3` native binding in the bundle.

## Docs

- `docs/superpowers/specs/` — design specs (data model, PWA + responsive)
- `docs/superpowers/plans/` — implementation plans (executed via subagent-driven workflow)

## Out of scope / known gaps

- No service worker; PWA scope is installable-only (manifest + icons + theme).
- No tablet-specific breakpoint; tablet inherits desktop layout ≥768px.
- No dark mode.
- Browser smoke tests + Lighthouse PWA audit are manual — automation hasn't been wired up.
