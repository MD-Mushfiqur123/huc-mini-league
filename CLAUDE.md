# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Project

Hanoi Ultimate Club — King and Queen League (6v6 hat-format Ultimate Frisbee) manager. Next.js 16 + SQLite (better-sqlite3) + Tailwind v4 + Dexie (IndexedDB for offline live tracker). Vietnamese UI strings.

## Commands

```bash
npm run dev              # dev server
npm run build            # production build (standalone output)
npm start                # run built server
npm test                 # vitest run
npm run test:watch       # vitest watch
npm run lint             # eslint
npm run icons            # regenerate PWA icons from public/assets/turtle-logo.svg
npm run seed:e2e         # wipe data/huc.db* + seed clean 5-week × 2-game season w/ 20 Test players
npm run migrate:dates    # one-shot DB migration to DD/MM/YYYY date format
npx tsc --noEmit         # type check only
```

Test single file: `npm test -- lib/__tests__/scoring.test.ts`. Test single name: `npm test -- -t "name pattern"`.

Vitest config: default env is `node`. For React component tests, opt into jsdom per-file via a `// @vitest-environment jsdom` docblock at the top of the test file (Vitest 4 removed `environmentMatchGlobs`). Global setup in `vitest.setup.ts` registers `@testing-library/jest-dom/vitest` + `fake-indexeddb/auto`. Component tests must explicitly call `afterEach(cleanup)` because `vitest.config.ts` sets `globals: false`, which prevents RTL's auto-cleanup hook from registering.

`seed:e2e` (`scripts/seed-e2e.ts`) is destructive — drops `data/huc.db`, `huc.db-wal`, `huc.db-shm` before reseeding. Use for fixture resets; do not run against any DB you want to keep.

## Branches

Single long-lived branch: `main` (local + `origin/main`). No `master` branch — it does not exist locally or on remote. All work commits to `main`; PRs target `main`. Do not attempt to `git checkout master`, merge into `master`, or push to `master`.

Docker: `cp .env.example .env.local` (set `ADMIN_PASSWORD`), then `docker compose up --build`. Compose loads container env via `env_file: .env.local`. Data persists in named volume `huc-data` → `/app/data/huc.db`. The `huc-league` service attaches to two networks: `default` (compose-managed) and external `web_network` (for reverse-proxy integration). Bring it up: `docker network create web_network` once before `docker compose up`, otherwise compose fails to attach.

Commits in this repo must pass `-c commit.gpgsign=false` to `git commit` due to local signing server misconfig.

## Score formula (load-bearing)

`Score = PD/2 + G + A + B − (TA + D)/2 − STL + 2C`

Per `lib/scoring.ts:SCORE_FORMULA`. `C` = callahans. `STL` subtracted (counted against on-field opportunism in this scheme — not a typo).

- `PD` = team_score − opp_score, summed across matches for season totals
- `computeScore(StatRow)` uses pre-aggregated `pd` (season view)
- `computeMatchScore(MatchStatRow)` computes PD inline from per-match `team_score`/`opp_score`
- Both functions in `lib/scoring.ts`. Equivalent at the sum level.

Per-player **W** (wins) and **L** (losses) are aggregated alongside the scoring stats in `getSeasonLeaderboard`. They do NOT feed the score formula — they are display-only metrics surfaced as their own leaderboard columns and player-profile tiles.

`getSeasonLeaderboard` LEFT JOINs from `players`, so every roster player gets a row even with no completed matches (zero-filled stats). This makes the leaderboard non-blank at season start. King/Queen panel on home (`app/page.tsx`) guards with `matches_played > 0` to avoid crowning zero-stat players; Top G/A/B/W and Top PP panels already filter by stat > 0.

**Tiebreaker chain (canonical, shared):** `[primary] → Female-first → W → PP → (G+A+B) → -(TA+Dr) → Alpha(name)`. Implemented in `lib/tiebreakers.ts:compareTiebreaker`. Every leaderboard surface uses this chain; only `[primary]` differs (Score for season + King/Queen, MatchScore for MVP + game-detail team table, the stat itself for home Top-G/A/B/PP/W panels). `TiebreakerStatKey` is `'w' | 'pp' | 'gab'`. When the primary key is one of those, callers pass `skipKeys: [key]` to omit it from the rest. Home Top-G/A/B panels pass `skipKeys: ['gab']` so the sum step does not re-count the primary stat. The tail steps `-(TA+Dr)` (ASC, cleaner play ranks higher) and `Alpha(name)` (Vietnamese `Intl.Collator`) are deterministic finalizers — never skipped, never tied. The game-detail team table also passes `skipKeys: ['w']` because all players on a team share the same W (no-op on that surface).

## Data model

`seasons` → `matchdays` (1:N) → `matches` (1:N, `games_per_week` per matchday — defaults to 2 but season-configurable) → `player_match` (M:N players × matches).

**Terminology:** internal table names stay `matchdays` / `matches` but every user-facing surface uses **week** / **game** (Vietnamese: `TUẦN` / `TRẬN`). The matchday position column is `week_number` (not `round_number`). Public/admin route slugs (`lich-tran`, `tran-dau`, `ghi-tran`) are kept for bookmark stability.

Each matchday has multiple matches (hat reshuffle support — teams can differ between matches). `player_match` joins per match with `team` ('green'|'red'), per-match stat counters (g, a, b, ta, d, stl, pp), no MVP field. MVP is **derived on read** by `deriveMatchMvp` (`lib/mvp.ts`), not stored — top match score across both teams, tiebroken via the MVP chain above. Avoids stat-edit desync.

**Team labels:** DB column values stay `'green' | 'red'`. UI surfaces (both admin and public) use `TURTLE` (green) and `DRAGON` (red). Admin roster picker (`RosterEditor.tsx`) labels buttons `TURTLE` / `DRAGON` / `OFF`; public match-overview (`MatchOverview.tsx`) uses `TURTLE` / `DRAGON` headers.

Stat field `ta` (throwaways) replaced earlier `t`. CSV uploads accept either via `app/api/upload/parse/route.ts` for legacy compat.

**Status state machines** (`status` is source of truth; datetimes display-only):
- Season: `draft | active | archived` (see "Season config" below).
- Matchday: `upcoming | completed`. **No `cancelled` or `postponed` state in practice** — cancelling a week is a hard delete (DELETE `/api/matchdays/[id]`); cascades through matches → player_match + point_events via FK `ON DELETE CASCADE`. The Hoãn (postpone) button was removed from `WeekStatusActions.tsx`; postpone has no UI surface anymore. The CHECK constraint + `Matchday['status']` type union still include `'postponed' | 'cancelled'` for back-compat, but `updateMatchdayStatus` throws on cancelled. One-time migrations in `initSchema` purge cancelled rows and rewrite any legacy `postponed` → `upcoming` on every connection init (`lib/db.ts:145-146`).
- Match: `upcoming | completed | cancelled`.

**End-of-season awards** at archive time: `seasons.king_player_id` (top-Score male) and `seasons.queen_player_id` (top-Score female) get snapshotted. Active season computes live.

Schema lives in `lib/db.ts:initSchema`. DB at `data/huc.db`. Seed via `seedIfEmpty()` from `lib/seed.ts` invoked on first page load.

**Player name uniqueness**: `players.name` is enforced unique case-insensitively via `idx_players_name_unique` (NOCASE) created in `initSchema`. `upsertPlayer` pre-checks for clashes and throws `DuplicatePlayerNameError` (exported from `lib/db.ts`). `POST /api/players` catches it and returns HTTP 409 with a Vietnamese message; the admin edit page redirects with `?err=name-taken&taken=…` and renders a banner. `findPlayerByName` is also `COLLATE NOCASE`. If existing data already contains duplicates, `ensurePlayerNameUniqueIndex` skips index creation and logs a warning instead of failing schema init — admin must rename via DB before the index is enforced.

## Season config (preparation phase + lock)

Season lifecycle is `draft → active → archived`. Three config fields are admin-editable while `status='draft'`: `total_weeks`, `games_per_week`, `planned_start_date`. Once `activateSeason(id)` flips to `'active'`, all writes to those columns must go through `updateDraftSeason`, which throws on non-draft rows. `number` is auto-assigned (`MAX(number)+1`) at draft creation. `planned_start_date` column + API still exist for back-compat but the UI surface was removed from `SeasonDraftForm` and `mua-giai/[seasonId]/page.tsx` — treat it as a vestigial field. Admin edits happen via `SeasonDraftForm` in `app/admin/mua-giai/[seasonId]/`.

**Coexistence rule:** at most one of `draft` / `active` can exist at a time. `createSeason` and `activateSeason` both enforce. Archived seasons accumulate without limit.

Week creation (`createMatchdayWithMatches`) requires `season.status === 'active'` and inserts exactly `season.games_per_week` matches. The number of games is therefore season-level, not per-week. `week_number` is **not** user-entered — `POST /api/matchdays` derives it via `getNextWeekNumber(seasonId)` = `(MAX(week_number) ?? 0) + 1` and rejects when next > `season.total_weeks`. Any `week_number` field in the request body is ignored.

Design spec: `docs/superpowers/specs/2026-05-19-season-config-design.md`.

## Offline live tracker

Live event tracker (admin records points in real-time) is offline-first. Writes hit IndexedDB first, sync to server opportunistically. Entry: `app/admin/tran-dau/[matchId]/track/Tracker.tsx`.

**IDB + outbox (unchanged across the action-first overhaul):**
- `lib/idb/db.ts` — Dexie database `huc-tracker`, 3 stores: `matchCache` (per-match roster + cached points), `outbox` (queued ops), `serviceMeta` (kv).
- `lib/idb/outbox.ts` — single-flight `flushOutbox(matchId)` drains pending ops with exponential backoff `[1, 2, 4, 8, 16, 30]s`. Skips when `navigator.onLine === false`.
- Outbox op kinds: `POST` (new point), `PATCH` (edit point N), `DELETE { target: 'last' }`, `FINISH`.
- Server idempotency via `client_uuid` on each cached point. Outbox treats HTTP 409 as success, 422 as fatal (marks row `failed`), everything else retry.
- Service worker: `public/tracker-sw.js`, registered by `components/RegisterTrackerSW.tsx`. SW is scoped to tracker pages only.

**Action-first wizard (current model — see `docs/superpowers/specs/2026-05-24-tracker-ux-overhaul-design.md`):**

The active-point UI is a guided wizard. The scorekeeper taps an action button first, then taps player tiles to resolve the chain. No per-row stat clusters, no per-stat cooldown lock, no separate prompt phases.

Action bar (center, between TURTLE and DRAGON tile grids): **SCORE · TA · DR · ST · Cal** (`Cal` far right to avoid accidental taps). Chain flows:
- **SCORE** → pick scorer (any team) → pick assist (same team only) → REVIEW_POINT. No SKIP — unassisted goals use `Cal`.
- **Cal** → pick scorer (any team) → pick thrower (opposing team) → REVIEW_POINT.
- **TA** → pick thrower (any team) → pick defender (opposing team) OR SKIP → stamp + dynamic-undo button.
- **DR / ST** → pick player → stamp + dynamic-undo button.

`docs/superpowers/plans/2026-05-24-tracker-ux-overhaul.md` is the implementation plan.

### Tracker file layout

| File | Role |
|---|---|
| `app/admin/tran-dau/[matchId]/track/Tracker.tsx` | Top-level phase machine + IDLE / LINE_SELECT / REVIEW_POINT branches + outbox plumbing. Mounts `<ActivePoint>` for the ACTIVE_POINT phase. |
| `app/admin/tran-dau/[matchId]/track/ActivePoint.tsx` | Active-point composition: ScoreHeader + TileGrid (TURTLE) + ChainSubtitle + ActionBar + dynamic undo/back/cancel buttons + TileGrid (DRAGON). Owns chain substate via `useReducer`. |
| `lib/tracker-chain.ts` | **Pure reducer** `advance(chain, input) → next | commit | invalid`. Drives every chain transition (no React, no IDB). Exports `payloadToStamps(payload) → StampEvent[]`. |
| `lib/tracker-line-order.ts` | `sortByName(pids, roster)` (Vietnamese `Intl.Collator`) + `swapAtSlot(line, outgoing, incoming)` (slot-preserving sub). |
| `lib/tracker-stamps.ts` | Tally arithmetic (`Tally`, `applyTap`, `applyStamps`, `buildPairedStamps`). Unchanged across overhaul. |
| `components/tracker/ActionBar.tsx` | 5-button strip with armed/dim states. |
| `components/tracker/TileGrid.tsx` | 2-col pill grid per team. Caller controls `line` order (alpha at point start; sub swaps preserve index). Supports long-press → sub picker + `↔` sub-in badge. |
| `components/tracker/ChainSubtitle.tsx` | Single-question Vietnamese guidance text (`Ai ghi bàn?`, `Ai assist?`, `Ai mất đĩa?`, `Ai block?`, `Ai làm rớt?`, `Ai bị Stalled?`). |
| `components/tracker/SubPicker.tsx` | In-place bench picker that replaces the team's TileGrid during sub flow. |

### Phase machine (4 top-level phases)

`Phase` = `IDLE | LINE_SELECT | ACTIVE_POINT | REVIEW_POINT`. The four old prompt phases (`GOAL_PROMPT`, `CALLAHAN_PROMPT`, `ASSIST_PROMPT`, `BLOCK_PROMPT`, `THROWAWAY_PROMPT`) collapsed into `ACTIVE_POINT.chain: ChainState` (managed inside `ActivePoint.tsx`). The local active-point type is `ActivePointPhase` (renamed to avoid collision with the imported `<ActivePoint>` component).

SCORE / Cal commits transition to REVIEW_POINT (blocking screen, summary card + Undo / Tiếp tục). TA / DR / ST stamps stay in ACTIVE_POINT — they push to `eventStack` and surface a dynamic undo button labeled `↶ Undo #N TA·{name} + B·{name}` where `#N` is the eventStack length (lets the scorekeeper count repeats).

### Mid-point line + sub semantics

- `takeField()` alpha-sorts the chosen line via `sortByName` before constructing the ACTIVE_POINT phase. Alpha sort applies **only at point start**.
- Long-press a TileGrid tile (only when `chain.step === 'idle'`) opens `SubPicker`. The new pid takes the **same `line[i]`** as the outgoing pid via `swapAtSlot` — no re-sort mid-point. Protects the scorekeeper's positional muscle memory (see `memory/feedback_muscle_memory.md`).
- Subbed-in tile renders an `↔` badge for the rest of the point.

### Event stack + undo

`ActivePointPhase.eventStack: TallyEvent[]` records every stamp and substitution within the current point. `TallyEvent` is `{ type: 'stamp'; stamps: StampEvent[] } | { type: 'sub'; team; prevLine; prevParticipants }`. The dynamic undo button at the bottom of the active-point view pops one entry:
- `stamp` → `applyTap(-1)` for each stamp + slice the top entry. The toast/eventStack desync edge case is handled by `findLastIndex` on the stack (not just top check) so an intervening sub doesn't strand the stamp entry.
- `sub` → restore `lineGreen`/`lineRed` + `participants*` from the snapshot.

The stack survives REVIEW_POINT undo: when the goal is reverted, ACTIVE_POINT restores from `activePointSnapshot` with the full pre-goal stack intact. REVIEW_POINT undo also enqueues `DELETE { target: 'last' }` synchronously (NOT via `popLast`, which has an async IDB race).

### LINE_SELECT validation

`Vào sân` button is disabled until both teams have equal, non-zero counts within `LINE_CAP` (module-scope const at top of `Tracker.tsx`). Default cap is 6; setting `NEXT_PUBLIC_LIFT_LINE_CAP=1` at build time flips it to `Infinity` for ad-hoc testing (rebuild required because `NEXT_PUBLIC_*` is inlined into the client bundle). Toggle in `LineGrid` rejects taps past the cap; `Y hệt điểm trước` copies all previous participants (no cap re-check — relies on the prior point already being valid). Asymmetric counts (e.g. 5v6) are not allowed: both sides must match.

## Vietnamese routes (gloss)

Public:
- `/tran-dau/[matchId]` — game (match) detail
- `/dia-thu/[id]` — player profile. The zero-entry fallback path (`getSeasonLeaderboard` returns no row → synthesise) is now dead code since `getSeasonLeaderboard` LEFT JOINs `players` and always returns a row per roster player.

Admin (`/admin/*`, gated by `proxy.ts`):
- `ghi-tran` — enter game stats (live tracker landing). Sidebar + mobile list sorted by `week_number ASC, match_number ASC` via SQL.
- `lich-tran/[matchdayId]/sua`, `lich-tran/them` — week detail / create. `sua/WeekStatusActions.tsx` flips week to `completed` or deletes it entirely (Hoãn / postpone button removed).
- `mua-giai` — season management (draft prep, activate, archive, awards snapshot)
- `tran-dau/[matchId]/track` — live event tracker (offline-first)

**List sort order:** all week-listing surfaces sort ASC (week 1 on top) — admin sidebar rail (`lich-tran/layout.tsx`), admin schedule page (`lich-tran/page.tsx` past + upcoming), public "Tất cả tuần đấu" (`app/tran-dau/page.tsx`), and live tracker. `getMatchdays` SQL still returns `ORDER BY week_number DESC`; callers re-sort ASC locally. `getMatchesForSeason` SQL is `ORDER BY md.week_number ASC, m.match_number ASC`.

Vietnamese UI display strings use `TUẦN` (week) / `TRẬN` (game). Column label for drops is `Dr` (not `D`) to disambiguate from `B` at a glance.

**Date format**: all user-facing dates render as `DD/MM/YYYY`. Matchday `date` column stores `DD/MM/YYYY` (validated by `assertDateFormat`). Season `started_at`/`ended_at` come from SQLite `date('now')` (ISO `YYYY-MM-DD`) and must pass through `isoToDDMMYYYY` (`lib/date.ts`) before rendering. The shared `<DatePicker>` (`components/admin/DatePicker.tsx`) emits `DD/MM/YYYY`, supports controlled mode (`value` + `onChange`) and uncontrolled (`name` hidden input), and clamps to today onwards by default (`minToday=true`).

## Auth (admin portal)

- `app/admin/*` gated by `proxy.ts` (Next 16 renamed `middleware` → `proxy`). Cookie `huc_admin=ok` required.
- Password from `ADMIN_PASSWORD` env (default `huc2026` — change for prod).
- `lib/auth.ts` exposes `getSession()`, `requireAdmin()`, `checkPassword()`.
- Login at `/admin/login` → POST `/api/auth/login` sets the cookie.

## Styling

Tailwind v4 with `@theme` block in `app/globals.css` registers project tokens. Use `bg-green-500`, `text-ink-900`, `font-display`, `md:flex-row` etc. — they resolve to project palette and `--breakpoint-md: 48rem` (768px, the only custom breakpoint).

Two-tier responsive: mobile-first, `md:` = desktop. Public uses `BottomTabBar` mobile-only + collapsed `NavBar` (logo+season label). Admin uses `AdminShell` that widens from 480px → 1080px on desktop.

**Anti-pattern**: do NOT combine `style={{ all: 'unset' }}` with a styling `className`. Inline `style` outranks utilities — `all: unset` wipes everything the className was supposed to apply. If a `<button>` needs a CSS reset, rely on Tailwind v4 Preflight (handles most UA defaults) and add `border-0 bg-transparent p-0 outline-none` to className if anything bleeds through.

## Leaderboard tooltips

Every column header uses the `useInfoTooltip` hook in `components/Leaderboard.tsx`. The label *is* the button — no separate ⓘ icon. Headers are info surfaces only — **column sorting was removed** from both viewports; the list always renders in canonical `sortLeaderboard` order. Two surfaces from the same state:
- Desktop (`md:` ≥ 768px): `onMouseEnter` on the wrapper shows a `position: fixed` panel anchored via `getBoundingClientRect` to escape the right pane's `overflow-x-auto`. Panel is `hidden md:block`. Click is a no-op.
- Mobile: same label button — viewport check via `isDesktopViewport()` (matchMedia `(min-width: 48rem)`) routes the click. Mobile tap opens a centered `MobileInfoModal` with dimmed backdrop. Right-anchored panels get clipped by narrow viewports, so the modal is required.

When adding a new column, render its tooltip through `useInfoTooltip` — never the native `title` attribute.

## Leaderboard layout

`components/Leaderboard.tsx` renders two branched trees inside one `<section>`, keyed on viewport via Tailwind `md:hidden` / `hidden md:flex`.

**Desktop (≥768px)** — two static panes joined by a single border:
- Left pane: rank / ± / name / score (statically positioned, no `sticky`)
- Right pane: `overflow-x-auto` containing G/A/B/Dr/TA/STL/PP/W/L. Grid width is `repeat(COLS.length, 40px)` so adding/removing entries from the `COLS` array auto-resizes.
- Sticky header (`top-[68px] z-[5]`); scroll-sync between header right-pane and body right-pane via paired refs + `useEffect`.
- Row alignment maintained via fixed `height: 64px` per body row + `height: 44px` per header. Earlier sticky-column-in-grid approach was abandoned for jank reasons.

**Mobile (<768px)** — one flat 7-column grid per row: `#` / `±` / name+role / score / G / A / B. No horizontal scroll, no scroll-sync, header non-sticky. Row height 56px. Grid template `'32px 28px minmax(0,1fr) auto 28px 28px 28px'` lives in `mobileCols`. Mobile-only header helper `MobileColHeader` wraps a tap-to-open `MobileInfoModal` button; it has an `isDesktopViewport()` early-return so reuse outside `md:hidden` doesn't leak a hidden modal into the desktop tree.

Both trees are always mounted in the DOM; only `display` differs. Acceptable at current league scale (~30 players → ~60 rows total).

Design + plan: `docs/superpowers/specs/2026-05-21-mobile-leaderboard-design.md`, `docs/superpowers/plans/2026-05-21-mobile-leaderboard.md`.

## Optimistic updates pattern

The `dia-thu` admin uses React 19 `useOptimistic` + `useTransition` to make the sidebar rail reflect a new player instantly on submit. Pattern:
- Server layout fetches initial list and wraps `children` in a client `DiaThuProvider` (`app/admin/dia-thu/DiaThuRail.tsx`).
- The provider holds `useOptimistic(serverList, append)` and exposes `addOptimistic` + `startTransition` via context.
- Form (`them/page.tsx`) calls `addOptimistic` inside `startTransition` before the POST, then `router.refresh()` reconciles the optimistic overlay with the server-fetched list.

Apply this pattern when another admin list needs instant feedback. Optimistic rows must use a synthetic id (`optimistic-<slug>-<ts>`) and render as non-interactive so a stray click can't navigate to a 404.

## Next.js 16 specifics

- `proxy.ts` not `middleware.ts`. Export named function `proxy`.
- Page route params are `Promise<...>` — `async function PlayerPage({ params }: { params: Promise<{ id: string }> })` then `const { id } = await params`.
- Metadata + Viewport are separate exports. `themeColor` goes on `viewport`, not `metadata`.
- Standalone build: `output: "standalone"` in `next.config.ts`. `outputFileTracingIncludes` keeps the `better-sqlite3` native binding in the bundle.

## Docs

- `docs/superpowers/specs/` — design specs (data model, PWA + responsive)
- `docs/superpowers/plans/` — implementation plans (executed via subagent-driven workflow)

## Out of scope / known gaps

- Service worker is scoped to the live tracker only (`public/tracker-sw.js`). Rest of the app is installable-PWA but has no SW caching/offline behavior.
- No tablet-specific breakpoint; tablet inherits desktop layout ≥768px.
- No dark mode.
- Browser smoke tests + Lighthouse PWA audit are manual — automation hasn't been wired up.
