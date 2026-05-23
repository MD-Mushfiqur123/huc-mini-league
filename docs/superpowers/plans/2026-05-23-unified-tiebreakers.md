# Unified Tiebreakers Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace per-surface tiebreaker chains with one shared comparator so every leaderboard surface (season, MVP, game-detail team table, home Top X panels) breaks ties identically.

**Architecture:** New pure module `lib/tiebreakers.ts` exports a `TiebreakerRow` adapter type and a single `compareTiebreaker(a, b, skipKeys?)` comparator implementing the canonical chain `[primary] → Female-first → W → PP → G → A → B`. Each existing surface maps its row shape into `TiebreakerRow` locally, then calls the shared comparator. No DB or schema changes.

**Tech Stack:** TypeScript, Vitest, Next.js 16 (React 19), better-sqlite3 (unaffected — read-side change).

**Spec:** `docs/superpowers/specs/2026-05-23-unified-tiebreakers-design.md`

---

## File Structure

| File | Action | Responsibility |
|---|---|---|
| `lib/tiebreakers.ts` | Create | `TiebreakerRow` type, `TIEBREAKER_REST`, `compareTiebreaker` |
| `lib/__tests__/tiebreakers.test.ts` | Create | Unit tests for the comparator |
| `lib/leaderboard.ts` | Modify | `sortLeaderboard` uses `compareTiebreaker` |
| `lib/__tests__/leaderboard.test.ts` | Modify | Add W-tiebreaker test; verify new gender position |
| `lib/mvp.ts` | Modify | `deriveMatchMvp` uses `compareTiebreaker` + derives per-row W |
| `lib/__tests__/mvp.test.ts` | Modify | Add W-tiebreaker test |
| `app/page.tsx` | Modify | `topBy` + `topPP3` use `compareTiebreaker` via local adapter |
| `components/MatchOverview.tsx` | Modify | `TeamTable` sort uses `compareTiebreaker` with `skipKeys: ['w']` |
| `CLAUDE.md` | Modify | Replace three per-surface tiebreaker paragraphs with canonical-chain note |

---

## Task 1: Create the shared comparator (TDD)

**Files:**
- Create: `lib/tiebreakers.ts`
- Test: `lib/__tests__/tiebreakers.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `lib/__tests__/tiebreakers.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { compareTiebreaker, type TiebreakerRow } from '../tiebreakers';

function row(over: Partial<TiebreakerRow>): TiebreakerRow {
  return { primary: 0, female: false, w: 0, pp: 0, g: 0, a: 0, b: 0, ...over };
}

describe('compareTiebreaker', () => {
  it('primary desc wins', () => {
    expect(compareTiebreaker(row({ primary: 10 }), row({ primary: 5 }))).toBeLessThan(0);
    expect(compareTiebreaker(row({ primary: 5 }), row({ primary: 10 }))).toBeGreaterThan(0);
  });

  it('primary tie → female-first', () => {
    const f = row({ primary: 5, female: true });
    const m = row({ primary: 5, female: false });
    expect(compareTiebreaker(f, m)).toBeLessThan(0);
    expect(compareTiebreaker(m, f)).toBeGreaterThan(0);
  });

  it('primary + gender tie → W desc', () => {
    const winner = row({ primary: 5, female: true, w: 3 });
    const loser  = row({ primary: 5, female: true, w: 1 });
    expect(compareTiebreaker(winner, loser)).toBeLessThan(0);
  });

  it('walks through PP after W', () => {
    const high = row({ primary: 5, w: 2, pp: 20 });
    const low  = row({ primary: 5, w: 2, pp: 5 });
    expect(compareTiebreaker(high, low)).toBeLessThan(0);
  });

  it('walks G → A → B at the end', () => {
    const a = row({ primary: 1, w: 1, pp: 1, g: 5, a: 2, b: 1 });
    const b = row({ primary: 1, w: 1, pp: 1, g: 3, a: 4, b: 1 });
    expect(compareTiebreaker(a, b)).toBeLessThan(0); // g wins

    const c = row({ primary: 1, w: 1, pp: 1, g: 3, a: 5, b: 1 });
    const d = row({ primary: 1, w: 1, pp: 1, g: 3, a: 2, b: 5 });
    expect(compareTiebreaker(c, d)).toBeLessThan(0); // a wins

    const e = row({ primary: 1, w: 1, pp: 1, g: 3, a: 2, b: 5 });
    const f = row({ primary: 1, w: 1, pp: 1, g: 3, a: 2, b: 1 });
    expect(compareTiebreaker(e, f)).toBeLessThan(0); // b wins
  });

  it('returns 0 when all fields equal', () => {
    const same = row({ primary: 5, female: true, w: 1, pp: 1, g: 1, a: 1, b: 1 });
    expect(compareTiebreaker(same, { ...same })).toBe(0);
  });

  it('skipKeys=["w"] ignores W difference, falls through to PP', () => {
    const a = row({ primary: 5, w: 0, pp: 20 });
    const b = row({ primary: 5, w: 99, pp: 5 });
    expect(compareTiebreaker(a, b, ['w'])).toBeLessThan(0); // PP wins; W ignored
  });

  it('skipKeys=["g"] ignores G difference (primary-skip case)', () => {
    const a = row({ primary: 5, g: 0, a: 10 });
    const b = row({ primary: 5, g: 99, a: 1 });
    expect(compareTiebreaker(a, b, ['g'])).toBeLessThan(0); // A wins; G ignored
  });

  it('honors multiple skipKeys', () => {
    const a = row({ primary: 5, w: 0, pp: 0, g: 99, a: 10 });
    const b = row({ primary: 5, w: 99, pp: 99, g: 0, a: 1 });
    expect(compareTiebreaker(a, b, ['w', 'pp'])).toBeLessThan(0); // G wins
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- lib/__tests__/tiebreakers.test.ts`
Expected: FAIL with `Cannot find module '../tiebreakers'`.

- [ ] **Step 3: Implement the comparator**

Create `lib/tiebreakers.ts`:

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
  skipKeys: readonly TiebreakerStatKey[] = [],
): number {
  if (b.primary !== a.primary) return b.primary - a.primary;
  if (a.female !== b.female) return a.female ? -1 : 1;
  for (const k of TIEBREAKER_REST) {
    if (skipKeys.includes(k)) continue;
    if (b[k] !== a[k]) return b[k] - a[k];
  }
  return 0;
}
```

- [ ] **Step 4: Run tests to verify pass**

Run: `npm test -- lib/__tests__/tiebreakers.test.ts`
Expected: all 9 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/tiebreakers.ts lib/__tests__/tiebreakers.test.ts
git -c commit.gpgsign=false commit -m "feat(tiebreakers): add shared comparator with canonical chain"
```

---

## Task 2: Migrate `sortLeaderboard` to the shared comparator

**Files:**
- Modify: `lib/leaderboard.ts`
- Test: `lib/__tests__/leaderboard.test.ts`

- [ ] **Step 1: Add failing test for new gender position + W tiebreaker**

Append to `lib/__tests__/leaderboard.test.ts` (inside the `describe('sortLeaderboard', ...)` block, before the closing `});`):

```ts
  it('tied on score: female outranks male even when male has more stats', () => {
    const sorted = sortLeaderboard([
      row({ player_id: 'm_high_g', gender: 'male',   pd: 0, g: 5 }),
      row({ player_id: 'f_low_g',  gender: 'female', pd: 0, g: 5 }),
    ]);
    expect(sorted[0].player_id).toBe('f_low_g');
  });

  it('tied through score+gender: W desc breaks before PP', () => {
    const sorted = sortLeaderboard([
      row({ player_id: 'fewer_w', gender: 'female', pd: 0, g: 2, w: 1, pp: 99 }),
      row({ player_id: 'more_w',  gender: 'female', pd: 0, g: 2, w: 5, pp: 0  }),
    ]);
    expect(sorted[0].player_id).toBe('more_w');
  });
```

- [ ] **Step 2: Run tests to verify new ones fail**

Run: `npm test -- lib/__tests__/leaderboard.test.ts`
Expected: the two new tests FAIL (`f_low_g` not first; `more_w` not first) because current chain places gender last and has no W key.

- [ ] **Step 3: Refactor `sortLeaderboard` to use the comparator**

Replace `lib/leaderboard.ts` contents with:

```ts
import { computeScore } from './scoring';
import { compareTiebreaker } from './tiebreakers';

export type Gender = 'male' | 'female';

export type LeaderboardEntry = {
  player_id: string;
  name: string;
  gender: Gender;
  role: string;
  number: number | null;
  matches_played: number;
  pp: number;
  g: number;
  a: number;
  b: number;
  ta: number;
  d: number;
  stl: number;
  c: number;
  pd: number;
  apps_green: number;
  apps_red: number;
  w: number;
  l: number;
  score?: number;
};

export type RankedEntry = LeaderboardEntry & { score: number; rank: number };

export function sortLeaderboard(entries: LeaderboardEntry[]): RankedEntry[] {
  const withScore = entries.map(e => ({ ...e, score: computeScore(e) }));
  withScore.sort((a, b) => compareTiebreaker(
    { primary: a.score, female: a.gender === 'female', w: a.w, pp: a.pp, g: a.g, a: a.a, b: a.b },
    { primary: b.score, female: b.gender === 'female', w: b.w, pp: b.pp, g: b.g, a: b.a, b: b.b },
  ));
  return withScore.map((e, i) => ({ ...e, rank: i + 1 }));
}
```

(Delete the old `genderRank` helper — no longer referenced.)

- [ ] **Step 4: Run leaderboard tests**

Run: `npm test -- lib/__tests__/leaderboard.test.ts`
Expected: all tests PASS (existing + 2 new).

- [ ] **Step 5: Commit**

```bash
git add lib/leaderboard.ts lib/__tests__/leaderboard.test.ts
git -c commit.gpgsign=false commit -m "refactor(leaderboard): use shared tiebreaker comparator"
```

---

## Task 3: Migrate `deriveMatchMvp` to the shared comparator

**Files:**
- Modify: `lib/mvp.ts`
- Test: `lib/__tests__/mvp.test.ts`

- [ ] **Step 1: Add failing test for W insertion**

Append inside the `describe('deriveMatchMvp', ...)` block in `lib/__tests__/mvp.test.ts`, before the closing `});`:

```ts
  it('tied through gender: player on winning team beats player on losing team', () => {
    // Construct a MatchScore tie across teams:
    // green winner: pd/2 = (13-5)/2 = 4; +1g = 5
    // red loser:    pd/2 = (5-13)/2 = -4; +9g = 5
    // Both male, same pp (5). Old chain falls to G next → loser wins (9>1).
    // New chain checks W before G → winner wins.
    const mvp = deriveMatchMvp(
      [
        row({ player_id: 'winner', team: 'green', gender: 'male', g: 1, pp: 5 }),
        row({ player_id: 'loser',  team: 'red',   gender: 'male', g: 9, pp: 5 }),
      ],
      13, 5,
    );
    expect(mvp?.player_id).toBe('winner');
  });
```

- [ ] **Step 2: Run mvp tests to verify the new one fails**

Run: `npm test -- lib/__tests__/mvp.test.ts`
Expected: the new test FAILS — current chain has no W key and falls through to G, so `loser` is picked.

- [ ] **Step 3: Refactor `deriveMatchMvp`**

Replace `lib/mvp.ts` contents with:

```ts
import { computeMatchScore } from './scoring';
import type { Gender } from './leaderboard';
import { compareTiebreaker } from './tiebreakers';

export type MatchPlayerRow = {
  player_id: string;
  gender: Gender;
  team: 'green' | 'red';
  g: number; a: number; b: number; ta: number; d: number; stl: number; c: number; pp: number;
};

export function deriveMatchMvp(
  rows: MatchPlayerRow[],
  greenScore: number,
  redScore: number,
): MatchPlayerRow | null {
  if (rows.length === 0) return null;
  const greenWon = greenScore > redScore ? 1 : 0;
  const redWon   = redScore   > greenScore ? 1 : 0;
  const wonFor = (team: 'green' | 'red') => (team === 'green' ? greenWon : redWon);

  const scored = rows.map(r => ({
    row: r,
    score: computeMatchScore({
      g: r.g, a: r.a, b: r.b, ta: r.ta, d: r.d, stl: r.stl, c: r.c,
      team_score: r.team === 'green' ? greenScore : redScore,
      opp_score:  r.team === 'green' ? redScore   : greenScore,
    }),
  }));
  scored.sort((a, b) => compareTiebreaker(
    { primary: a.score, female: a.row.gender === 'female', w: wonFor(a.row.team), pp: a.row.pp, g: a.row.g, a: a.row.a, b: a.row.b },
    { primary: b.score, female: b.row.gender === 'female', w: wonFor(b.row.team), pp: b.row.pp, g: b.row.g, a: b.row.a, b: b.row.b },
  ));
  return scored[0].row;
}
```

- [ ] **Step 4: Run mvp tests**

Run: `npm test -- lib/__tests__/mvp.test.ts`
Expected: all tests PASS (existing + 1 new).

- [ ] **Step 5: Commit**

```bash
git add lib/mvp.ts lib/__tests__/mvp.test.ts
git -c commit.gpgsign=false commit -m "refactor(mvp): use shared tiebreaker comparator with derived W"
```

---

## Task 4: Migrate home page panels (`topBy`, `topPP3`)

**Files:**
- Modify: `app/page.tsx`

- [ ] **Step 1: Read current `topBy`/`topPP3` block**

Open `app/page.tsx` and locate lines ~28-55 (the `topBy` arrow function and `topPP3` const). Confirm shape against this plan.

- [ ] **Step 2: Replace `topBy` and `topPP3` with comparator-based versions**

Add this import near the top of `app/page.tsx`:

```ts
import { compareTiebreaker, type TiebreakerRow, type TiebreakerStatKey } from '@/lib/tiebreakers';
```

Then update the existing `formatScore, computeScore` import line — `computeScore` becomes unused after this task (its only call sites are lines 39 and 53, both replaced below). Change:

```ts
import { formatScore, computeScore } from '@/lib/scoring';
```
to:
```ts
import { formatScore } from '@/lib/scoring';
```

Replace the `topBy` arrow function and the `topPP3` block (lines ~34-55) with:

```ts
  const toTbRow = (r: typeof rowsRaw[number], primary: number): TiebreakerRow => ({
    primary,
    female: r.gender === 'female',
    w: r.w,
    pp: r.pp,
    g: r.g,
    a: r.a,
    b: r.b,
  });

  const topBy = (key: 'g' | 'a' | 'b' | 'w') => {
    const sorted = [...rowsRaw].sort((a, b) =>
      compareTiebreaker(toTbRow(a, a[key]), toTbRow(b, b[key]), [key as TiebreakerStatKey]),
    );
    return sorted[0] && sorted[0][key] > 0 ? sorted[0] : null;
  };
  const topG = topBy('g');
  const topA = topBy('a');
  const topB = topBy('b');
  const topW = topBy('w');

  const topPP3 = [...rowsRaw]
    .filter(r => r.pp > 0)
    .sort((a, b) => compareTiebreaker(toTbRow(a, a.pp), toTbRow(b, b.pp), ['pp']))
    .slice(0, 3);
```

- [ ] **Step 3: Type-check and lint**

Run: `npx tsc --noEmit`
Expected: PASS (no errors).

Run: `npm run lint`
Expected: PASS (no new warnings in `app/page.tsx`).

- [ ] **Step 4: Verify the page still renders**

Run: `npm test`
Expected: full suite PASSES — no UI tests exist for `app/page.tsx`, but the type check + lint are the safety net here.

- [ ] **Step 5: Commit**

```bash
git add app/page.tsx
git -c commit.gpgsign=false commit -m "refactor(home): use shared tiebreaker for Top G/A/B/W and Top PP"
```

---

## Task 5: Migrate `MatchOverview.TeamTable`

**Files:**
- Modify: `components/MatchOverview.tsx`

- [ ] **Step 1: Add tiebreaker import**

Open `components/MatchOverview.tsx`. Add at the top, after existing imports:

```ts
import { compareTiebreaker, type TiebreakerRow } from '@/lib/tiebreakers';
```

- [ ] **Step 2: Update `TeamTable` sort**

Locate line ~96 (`enriched.sort((a, b) => b.score - a.score);`) inside the `TeamTable` component. Replace it with:

```ts
  const teamWon = matchScores.team > matchScores.opp ? 1 : 0;
  const toTb = (r: typeof enriched[number]): TiebreakerRow => ({
    primary: r.score,
    female: r.gender === 'female',
    w: teamWon,
    pp: r.pp,
    g: r.g,
    a: r.a,
    b: r.b,
  });
  enriched.sort((a, b) => compareTiebreaker(toTb(a), toTb(b), ['w']));
```

(All players on this team share `teamWon`, so the `['w']` skip enforces that W contributes nothing — chain falls straight to PP → G → A → B.)

- [ ] **Step 3: Type-check**

Run: `npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 4: Full test pass**

Run: `npm test`
Expected: ALL tests PASS.

- [ ] **Step 5: Commit**

```bash
git add components/MatchOverview.tsx
git -c commit.gpgsign=false commit -m "refactor(match-overview): sort team table via shared tiebreaker"
```

---

## Task 6: Update `CLAUDE.md` docs

**Files:**
- Modify: `CLAUDE.md`

- [ ] **Step 1: Replace the three tiebreaker paragraphs**

In `CLAUDE.md`, find the three consecutive paragraphs under the "Score formula (load-bearing)" section that begin:

1. `Leaderboard tiebreaker chain: **Score → PP → G → A → B → Female-before-Male**...`
2. `MVP per-match tiebreaker (`lib/mvp.ts:deriveMatchMvp`): **MatchScore → PP → Female-before-Male → G → A → B**...`
3. `Home-page Top G/A/B/W panel uses its own chain (`app/page.tsx:topBy`): **stat desc → Female-before-Male → more W → higher Score**. Top PP panel (`topPP3`): **PP desc → Female-before-Male → higher Score**. Different chains for different surfaces — do not assume one is canonical.`

Replace all three paragraphs with this single block:

```markdown
**Tiebreaker chain (canonical, shared):** `[primary] → Female-first → W → PP → G → A → B`. Implemented in `lib/tiebreakers.ts:compareTiebreaker`. Every leaderboard surface uses this chain; only `[primary]` differs (Score for season + King/Queen, MatchScore for MVP + game-detail team table, the stat itself for home Top G/A/B/W/PP panels). When the primary key is one of `{W, PP, G, A, B}`, callers pass `skipKeys: [key]` to omit it from the rest. The game-detail team table also passes `skipKeys: ['w']` because all players on a team share the same W (no-op on that surface).
```

- [ ] **Step 2: Verify other doc references**

Run: `grep -rn "Female-before-Male\|Female-first\|tiebreaker chain" CLAUDE.md AGENTS.md docs/`
Expected: only the canonical block in `CLAUDE.md` and references in `docs/superpowers/specs/2026-05-23-unified-tiebreakers-design.md` remain. If any other doc still describes the old per-surface chains, update it to point at the spec.

- [ ] **Step 3: Commit**

```bash
git add CLAUDE.md
git -c commit.gpgsign=false commit -m "docs: replace per-surface tiebreaker paragraphs with canonical chain"
```

---

## Final verification

- [ ] Run full test suite: `npm test`
- [ ] Type check: `npx tsc --noEmit`
- [ ] Lint: `npm run lint`
- [ ] Build: `npm run build`
- [ ] Manual smoke (optional): `npm run dev`, open home page + a completed game detail, confirm leaderboard and team tables render in expected order.

All four commands should pass. If any fail, fix before declaring done.
