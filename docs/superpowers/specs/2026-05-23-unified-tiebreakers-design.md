# Unified Tiebreakers

**Date:** 2026-05-23
**Status:** Design

## Problem

Tiebreaker logic drifts across four surfaces today:

| Surface | File | Current chain |
|---|---|---|
| Season leaderboard | `lib/leaderboard.ts:sortLeaderboard` | Score → PP → G → A → B → Female-first |
| MVP per game | `lib/mvp.ts:deriveMatchMvp` | MatchScore → PP → **Female-first** → G → A → B |
| Home Top G/A/B/W panel | `app/page.tsx:topBy` | stat → **Female-first** → W → Score |
| Home Top PP panel | `app/page.tsx:topPP3` | PP → **Female-first** → Score |
| Game-detail team table | `components/MatchOverview.tsx:96` | Score only — no tiebreakers |
| King/Queen panel | `app/page.tsx:31-32` | Reuses season chain |

Issues:

- Female-first sits in different positions across surfaces (last vs early).
- Game-detail team table has no tiebreakers — ties resolve by insertion order.
- W (wins) appears as a tiebreaker on home panels only, never on the season or MVP chains.
- Top PP / Top stat chains end after 2 keys; season chain continues 5 deep.

A user looking at the home page vs the leaderboard vs a game detail can see contradictory orderings for the same set of tied players.

## Goal

Single canonical tiebreaker chain used by every leaderboard surface. Only the primary key changes per surface; the secondary chain is identical everywhere.

## Canonical chain

```
[primary] → Female-first → W → PP → G → A → B
```

- `[primary]` is the surface's headline stat (Score, MatchScore, G, A, B, PP, W).
- `Female-first` always sits in position 2.
- Remaining stat order: `W → PP → G → A → B`.
- When the primary key is one of `{W, PP, G, A, B}`, it is skipped in the rest of the chain (no-op duplicate compare).

### Per-surface primary + skip mapping

| Surface | Primary | Skip keys |
|---|---|---|
| Season leaderboard | Score | — |
| MVP per game | MatchScore | — |
| Game-detail team table | MatchScore | `w` (whole team shares win/loss; W is a no-op on this surface) |
| Home Top G | G | `g` |
| Home Top A | A | `a` |
| Home Top B | B | `b` |
| Home Top W | W | `w` |
| Home Top PP | PP | `pp` |
| King/Queen | Score (inherits from `sortLeaderboard`) | — |

## Architecture

New module `lib/tiebreakers.ts`. Pure functions, no DB or React dependencies. Each surface adapts its row shape into a common `TiebreakerRow` and calls a single comparator.

### API

```ts
export type TiebreakerRow = {
  primary: number;
  female: boolean;
  w: number;
  pp: number;
  g: number;
  a: number;
  b: number;
};

export type TiebreakerStatKey = 'w' | 'pp' | 'g' | 'a' | 'b';

export const TIEBREAKER_REST: readonly TiebreakerStatKey[] = ['w', 'pp', 'g', 'a', 'b'];

export function compareTiebreaker(
  a: TiebreakerRow,
  b: TiebreakerRow,
  skipKeys?: readonly TiebreakerStatKey[],
): number;
```

Comparator semantics:

1. `b.primary - a.primary` (desc)
2. Female before male (`a.female === true` ranks above `b.female === false`)
3. For each `k` in `TIEBREAKER_REST` not in `skipKeys`: `b[k] - a[k]` (desc)
4. Return 0 if all equal.

## Per-surface migration

### 1. `lib/leaderboard.ts:sortLeaderboard`

Replace the inline chain with a call to `compareTiebreaker`. Build `TiebreakerRow` from each `LeaderboardEntry` (W is already aggregated).

### 2. `lib/mvp.ts:deriveMatchMvp`

Derive per-row W from the game result: a player on the green team has W=1 iff `greenScore > redScore`; symmetric for red. Pass through `compareTiebreaker` with no skip keys.

### 3. `app/page.tsx:topBy`

Primary key is `r[key]` (e.g. `r.g`). Skip keys = `[key]`. Local helper `toTbRow(r, primary)` builds the row from a `LeaderboardEntry`. Filter `> 0` stays after the sort.

### 4. `app/page.tsx:topPP3`

Same shape as `topBy`. Primary = `r.pp`, skipKeys = `['pp']`. Filter `> 0` and `.slice(0, 3)` stay after the sort.

### 5. `components/MatchOverview.tsx:TeamTable`

Primary = `computeMatchScore(...)` (already computed per row), skipKeys = `['w']`. All players on the team share the same W, so the skip is enforcing what would otherwise be a no-op compare. Build `TiebreakerRow` from each enriched roster entry; gender is on `RosterEntry`.

### 6. King/Queen

No change — they consume `sortLeaderboard` output, which inherits the new chain.

## Tests

New file `lib/__tests__/tiebreakers.test.ts`:

1. Primary differs → primary wins (desc).
2. Primary tie, gender differs → female-first.
3. Primary tie, both female → W desc.
4. Primary tie, both female, W tie → PP desc.
5. Chain walks through PP → G → A → B.
6. All identical → returns 0.
7. `skipKeys=['w']` → W ignored even if differs; falls to PP.
8. `skipKeys=['g']` → G ignored (typical primary-skip case).
9. Multiple skipKeys honored.

Update existing tests:

- `lib/__tests__/leaderboard.test.ts` (if present): assert new ordering — gender is the 2nd tiebreaker, not the last.
- `lib/__tests__/mvp.test.ts`: update fixtures affected by W insertion. Add a case where two MatchScore+PP-tied players differ only by team result; the player on the winning team is picked.

UI panels (home `topBy`/`topPP3`, `MatchOverview.TeamTable`) are not unit-tested. Out of scope — render-order tests are brittle and the comparator is already covered.

## Behavior changes

User-visible consequences:

1. **Season leaderboard**: Score ties resolve by gender much earlier than before. Female players may move up vs their current rank.
2. **MVP per game**: W inserted between gender and stat chain. Players tied through gender on the losing team lose MVP to a winning-team counterpart in narrow cases.
3. **Game-detail team table**: no longer relies on insertion order for ties; players sort by the full chain (W skipped).
4. **Home Top G/A/B**: drops Score as the final tiebreaker; gains PP plus the remaining stat trio (richer chain).
5. **Home Top PP / Top W**: gain the full chain (W, PP, G, A, B minus primary) instead of stopping at gender + Score.
6. **King/Queen**: no change (gender filtered upstream).

## Risks

- E2E or snapshot fixtures keyed on specific orderings may need updates. Run `npm test` and `npm run seed:e2e` smoke.
- Tooltip strings for leaderboard columns may state the old chain. Audit `components/Leaderboard.tsx` and tooltip copy; update any stale references.
- `CLAUDE.md` documents the old per-surface chains under "Score formula (load-bearing)" — update once the migration lands.
- `docs/superpowers/specs/2026-05-21-mobile-leaderboard-design.md` may reference the old chain; check and update.

## Out of scope

- Per-week leaderboard snapshots — they consume `sortLeaderboard` and pick up the change automatically.
- No database migration; this is a pure logic change.
- No new column or new visible metric.
