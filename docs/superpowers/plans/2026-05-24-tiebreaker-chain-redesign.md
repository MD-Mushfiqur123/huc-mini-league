# Tiebreaker Chain Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the existing `[primary] → Female-first → W → PP → G → A → B` tiebreaker chain with `[primary] → Female-first → W → PP → (G+A+B) → -(TA+Dr) → Alpha(name)` across every leaderboard surface and FAQ copy.

**Architecture:** The chain lives in a single shared function `compareTiebreaker` in `lib/tiebreakers.ts`. Callers precompute aggregated fields (`gab`, `taDrop`) and pass them in alongside `name` for the alpha finalizer. The `TiebreakerStatKey` union shrinks from five keys to three (`'w' | 'pp' | 'gab'`); tail steps `-(TA+Dr)` and `Alpha(name)` are deterministic finalizers and never skipped. Five call sites adapt mechanically; FAQ copy and CLAUDE.md documentation update to reflect the new chain.

**Tech Stack:** TypeScript, Vitest, Next.js 16 (React 19), Tailwind v4. Tests use `@testing-library/react` with jsdom for component tests.

**Spec:** `docs/superpowers/specs/2026-05-24-tiebreaker-chain-redesign.md`

---

## File map

| File | Action | Responsibility |
|---|---|---|
| `lib/tiebreakers.ts` | Modify | Core type + compare function. New row shape (`gab`, `taDrop`, `name`), new tail, narrowed `TiebreakerStatKey`. |
| `lib/__tests__/tiebreakers.test.ts` | Modify | Full rewrite for new chain + Vietnamese collation. |
| `lib/leaderboard.ts` | Modify | `sortLeaderboard` builds new row shape. |
| `lib/mvp.ts` | Modify | `deriveMatchMvp` builds new row shape. |
| `components/MatchOverview.tsx` | Modify | `toTb` helper builds new row shape. |
| `app/page.tsx` | Modify | `toTbRow` + `topBy` + `topPP3` build new row shape; `topBy('g'|'a'|'b')` switches `skipKeys` to `['gab']`. |
| `app/faq/page.tsx` | Modify | Chain chip row + bullets + MVP details copy. |
| `app/faq/__tests__/page.test.tsx` | Modify | Chain assertion updated to new sequence. |
| `CLAUDE.md` | Modify | "Tiebreaker chain (canonical, shared)" paragraph rewritten. |

---

## Task 1: Rewrite `lib/tiebreakers.ts` (test-first)

**Files:**
- Modify: `lib/tiebreakers.ts`
- Test: `lib/__tests__/tiebreakers.test.ts`

- [ ] **Step 1: Replace the test file with the new chain coverage**

Open `lib/__tests__/tiebreakers.test.ts` and replace its entire content with:

```ts
import { describe, it, expect } from 'vitest';
import { compareTiebreaker, type TiebreakerRow } from '../tiebreakers';

function row(over: Partial<TiebreakerRow>): TiebreakerRow {
  return { primary: 0, female: false, w: 0, pp: 0, gab: 0, taDrop: 0, name: '', ...over };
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

  it('falls through to combined G+A+B (gab) after PP', () => {
    const high = row({ primary: 5, w: 2, pp: 10, gab: 12 });
    const low  = row({ primary: 5, w: 2, pp: 10, gab: 4 });
    expect(compareTiebreaker(high, low)).toBeLessThan(0);
  });

  it('falls through to TA+Dr (taDrop) after gab — fewer wins (ASC)', () => {
    const clean  = row({ primary: 5, w: 1, pp: 1, gab: 3, taDrop: 0 });
    const sloppy = row({ primary: 5, w: 1, pp: 1, gab: 3, taDrop: 4 });
    expect(compareTiebreaker(clean, sloppy)).toBeLessThan(0);
    expect(compareTiebreaker(sloppy, clean)).toBeGreaterThan(0);
  });

  it('falls through to Vietnamese alphabetical name after taDrop (ASC)', () => {
    const an   = row({ primary: 5, name: 'An' });
    const binh = row({ primary: 5, name: 'Bình' });
    expect(compareTiebreaker(an, binh)).toBeLessThan(0);
    expect(compareTiebreaker(binh, an)).toBeGreaterThan(0);
  });

  it('uses Vietnamese collation for diacritics', () => {
    const dang  = row({ primary: 5, name: 'Đăng' });
    const dung  = row({ primary: 5, name: 'Dũng' });
    // 'D' before 'Đ' in Vietnamese ordering
    expect(compareTiebreaker(dung, dang)).toBeLessThan(0);
  });

  it('returns 0 only when every field including name is equal', () => {
    const same = row({ primary: 5, female: true, w: 1, pp: 1, gab: 3, taDrop: 1, name: 'Linh' });
    expect(compareTiebreaker(same, { ...same })).toBe(0);
  });

  it('skipKeys=["w"] ignores W difference, falls through to PP', () => {
    const a = row({ primary: 5, w: 0, pp: 20 });
    const b = row({ primary: 5, w: 99, pp: 5 });
    expect(compareTiebreaker(a, b, ['w'])).toBeLessThan(0);
  });

  it('skipKeys=["gab"] ignores combined G+A+B difference (primary-skip case for Top-G/A/B)', () => {
    const a = row({ primary: 5, gab: 0, taDrop: 0, name: 'A' });
    const b = row({ primary: 5, gab: 99, taDrop: 5, name: 'B' });
    // gab is skipped → taDrop ASC decides → a wins
    expect(compareTiebreaker(a, b, ['gab'])).toBeLessThan(0);
  });

  it('honors multiple skipKeys', () => {
    const a = row({ primary: 5, w: 0, pp: 0, gab: 99, taDrop: 1 });
    const b = row({ primary: 5, w: 99, pp: 99, gab: 0, taDrop: 1 });
    expect(compareTiebreaker(a, b, ['w', 'pp'])).toBeLessThan(0);
  });

  it('tail steps are never skipped — taDrop still decides when all rest is skipped', () => {
    const clean  = row({ primary: 5, w: 0, pp: 0, gab: 0, taDrop: 0, name: 'X' });
    const sloppy = row({ primary: 5, w: 99, pp: 99, gab: 99, taDrop: 9, name: 'Y' });
    expect(compareTiebreaker(clean, sloppy, ['w', 'pp', 'gab'])).toBeLessThan(0);
  });
});
```

- [ ] **Step 2: Run the test file to confirm RED**

Run: `npx vitest run lib/__tests__/tiebreakers.test.ts`
Expected: All new assertions fail or TypeScript complains about missing fields on `TiebreakerRow`. This proves the suite is exercising new behavior.

- [ ] **Step 3: Replace `lib/tiebreakers.ts` with the new implementation**

Open `lib/tiebreakers.ts` and replace its entire content with:

```ts
export type TiebreakerRow = {
  primary: number;
  female: boolean;
  w: number;
  pp: number;
  gab: number;        // g + a + b precomputed by caller
  taDrop: number;     // ta + drop precomputed by caller
  name: string;
};

export type TiebreakerStatKey = 'w' | 'pp' | 'gab';

export const TIEBREAKER_REST: readonly TiebreakerStatKey[] = ['w', 'pp', 'gab'];

const nameCollator = new Intl.Collator('vi', { sensitivity: 'variant' });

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
  if (a.taDrop !== b.taDrop) return a.taDrop - b.taDrop;
  return nameCollator.compare(a.name, b.name);
}
```

- [ ] **Step 4: Run the test file to confirm GREEN**

Run: `npx vitest run lib/__tests__/tiebreakers.test.ts`
Expected: All 14 tests pass.

- [ ] **Step 5: Commit**

```bash
git add lib/tiebreakers.ts lib/__tests__/tiebreakers.test.ts
git -c commit.gpgsign=false commit -m "refactor(tiebreakers): collapse G/A/B into sum, add TA+Dr and alpha tail"
```

---

## Task 2: Adapt `lib/leaderboard.ts`

**Files:**
- Modify: `lib/leaderboard.ts:31-38`

- [ ] **Step 1: Update `sortLeaderboard` to build the new row shape**

Replace the body of `sortLeaderboard` so the `compareTiebreaker` call uses the new fields. The full new function:

```ts
export function sortLeaderboard(entries: LeaderboardEntry[]): RankedEntry[] {
  const withScore = entries.map(e => ({ ...e, score: computeScore(e) }));
  withScore.sort((a, b) => compareTiebreaker(
    {
      primary: a.score, female: a.gender === 'female',
      w: a.w, pp: a.pp,
      gab: a.g + a.a + a.b,
      taDrop: a.ta + a.d,
      name: a.name,
    },
    {
      primary: b.score, female: b.gender === 'female',
      w: b.w, pp: b.pp,
      gab: b.g + b.a + b.b,
      taDrop: b.ta + b.d,
      name: b.name,
    },
  ));
  return withScore.map((e, i) => ({ ...e, rank: i + 1 }));
}
```

- [ ] **Step 2: Verify TypeScript is happy**

Run: `npx tsc --noEmit`
Expected: No errors related to `lib/leaderboard.ts`. (Other files will still error until they are updated in later tasks; ignore those for now.)

- [ ] **Step 3: Commit**

```bash
git add lib/leaderboard.ts
git -c commit.gpgsign=false commit -m "refactor(leaderboard): pass gab/taDrop/name to compareTiebreaker"
```

---

## Task 3: Adapt `lib/mvp.ts`

**Files:**
- Modify: `lib/mvp.ts:5-35`

- [ ] **Step 1: Add `name` to `MatchPlayerRow` and update the sort call**

The MVP function currently has no `name` field on `MatchPlayerRow` — add it so the alpha finalizer is meaningful. Replace the entire file body with:

```ts
import { computeMatchScore } from './scoring';
import type { Gender } from './leaderboard';
import { compareTiebreaker } from './tiebreakers';

export type MatchPlayerRow = {
  player_id: string;
  name: string;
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
    {
      primary: a.score, female: a.row.gender === 'female',
      w: wonFor(a.row.team), pp: a.row.pp,
      gab: a.row.g + a.row.a + a.row.b,
      taDrop: a.row.ta + a.row.d,
      name: a.row.name,
    },
    {
      primary: b.score, female: b.row.gender === 'female',
      w: wonFor(b.row.team), pp: b.row.pp,
      gab: b.row.g + b.row.a + b.row.b,
      taDrop: b.row.ta + b.row.d,
      name: b.row.name,
    },
  ));
  return scored[0].row;
}
```

- [ ] **Step 2: Find every caller of `deriveMatchMvp` and confirm they already have `name` in their row objects**

Run: `grep -rn "deriveMatchMvp\|MatchPlayerRow" --include='*.ts' --include='*.tsx' .`

Read every match. For each call site, verify the row object passed already includes `name`. If any caller is missing `name`, add it from the underlying SQL row (player join).

- [ ] **Step 3: Run all tests to make sure nothing regressed**

Run: `npm test`
Expected: No new failures introduced by the MVP change. (Some FAQ/page tests may still pre-date later tasks; they will be addressed in their respective tasks.)

- [ ] **Step 4: Commit**

```bash
git add lib/mvp.ts
# add any caller files modified to pass `name`:
# git add <caller files if changed>
git -c commit.gpgsign=false commit -m "refactor(mvp): pass gab/taDrop/name to compareTiebreaker"
```

---

## Task 4: Adapt `components/MatchOverview.tsx`

**Files:**
- Modify: `components/MatchOverview.tsx:101-110`

- [ ] **Step 1: Confirm `RosterEntry` exposes a `name` field**

Run: `grep -n "type RosterEntry\|interface RosterEntry" components/MatchOverview.tsx`
Open and inspect the type definition. If `name` is not yet a field, add it — the public match-overview already renders player names, so the data is in scope; only the type may be missing the entry.

- [ ] **Step 2: Replace the `toTb` helper and the sort call**

Find the block at `components/MatchOverview.tsx:101-110` and replace with:

```ts
const toTb = (r: typeof enriched[number]): TiebreakerRow => ({
  primary: r.score,
  female: r.gender === 'female',
  w: teamWon,
  pp: r.pp,
  gab: r.g + r.a + r.b,
  taDrop: r.ta + r.d,
  name: r.name,
});
enriched.sort((a, b) => compareTiebreaker(toTb(a), toTb(b), ['w']));
```

- [ ] **Step 3: Run TypeScript check**

Run: `npx tsc --noEmit`
Expected: `components/MatchOverview.tsx` is clean.

- [ ] **Step 4: Commit**

```bash
git add components/MatchOverview.tsx
git -c commit.gpgsign=false commit -m "refactor(MatchOverview): pass gab/taDrop/name to compareTiebreaker"
```

---

## Task 5: Adapt `app/page.tsx` (six panels)

**Files:**
- Modify: `app/page.tsx:8` (import), `app/page.tsx:35-59` (helpers + Top panels)

- [ ] **Step 1: Update the `toTbRow` helper**

Replace the existing `toTbRow` (`app/page.tsx:35-43`) with:

```ts
const toTbRow = (r: typeof rowsRaw[number], primary: number): TiebreakerRow => ({
  primary,
  female: r.gender === 'female',
  w: r.w,
  pp: r.pp,
  gab: r.g + r.a + r.b,
  taDrop: r.ta + r.d,
  name: r.name,
});
```

- [ ] **Step 2: Update the `topBy` function so G/A/B use `'gab'` as the skip key**

The current `topBy` accepts `'g' | 'a' | 'b' | 'w'` and casts the same key into `skipKeys`. With G/A/B no longer in the chain, individual-stat sorts must skip the combined `gab` step so the sum does not re-apply the primary stat's weight. Replace `topBy` (`app/page.tsx:45-50`) with:

```ts
const topBy = (key: 'g' | 'a' | 'b' | 'w') => {
  const skipKey: TiebreakerStatKey = key === 'w' ? 'w' : 'gab';
  const sorted = [...rowsRaw].sort((a, b) =>
    compareTiebreaker(toTbRow(a, a[key]), toTbRow(b, b[key]), [skipKey]),
  );
  return sorted[0] && sorted[0][key] > 0 ? sorted[0] : null;
};
```

`topPP3` already passes `['pp']` and continues to work unchanged.

- [ ] **Step 3: Run TypeScript check**

Run: `npx tsc --noEmit`
Expected: `app/page.tsx` is clean.

- [ ] **Step 4: Commit**

```bash
git add app/page.tsx
git -c commit.gpgsign=false commit -m "refactor(home): switch Top-G/A/B tiebreak skip to gab, pass new row shape"
```

---

## Task 6: Update FAQ chain copy + test together (TDD on display)

**Files:**
- Modify: `app/faq/__tests__/page.test.tsx`
- Modify: `app/faq/page.tsx:117-138` (chain chip row, bullets, MVP entry)

- [ ] **Step 1: Replace the FAQ chain test**

Open `app/faq/__tests__/page.test.tsx` and replace the test `it('renders every TIEBREAKER_REST key in chain order', …)` (lines 29-41) with a new test that asserts the exact new chain sequence — not the old key list. The new test:

```ts
it('renders the canonical tiebreaker chain in order', () => {
  const { container } = render(<FaqPage />);
  const chain = container.querySelector('[data-tb-chain]');
  expect(chain).not.toBeNull();
  const text = chain!.textContent ?? '';
  const sequence = ['Score', 'Nữ-first', 'W', 'PP', '(G+A+B)', 'TA+Dr', 'A→Z'];
  let cursor = 0;
  for (const piece of sequence) {
    const found = text.indexOf(piece, cursor);
    expect(found, `expected "${piece}" after position ${cursor} in chain text "${text}"`).toBeGreaterThanOrEqual(0);
    cursor = found + piece.length;
  }
});
```

Also drop the now-unused `import { TIEBREAKER_REST } from '@/lib/tiebreakers';` at line 6.

- [ ] **Step 2: Run the FAQ test to confirm RED**

Run: `npx vitest run app/faq/__tests__/page.test.tsx`
Expected: The new chain test fails because the page still renders the old `TIEBREAKER_REST.map` output.

- [ ] **Step 3: Update the chain chip row in `app/faq/page.tsx`**

Find the block at `app/faq/page.tsx:122-132`:

```tsx
<div data-tb-chain className="mb-4 flex flex-wrap items-center gap-2">
  <ChainChip>Score</ChainChip>
  <span className="text-ink-500">→</span>
  <ChainChip>Nữ-first</ChainChip>
  {TIEBREAKER_REST.map(k => (
    <span key={k} className="contents">
      <span className="text-ink-500">→</span>
      <ChainChip dimmed>{k.toUpperCase()}</ChainChip>
    </span>
  ))}
</div>
```

Replace with explicit chips:

```tsx
<div data-tb-chain className="mb-4 flex flex-wrap items-center gap-2">
  <ChainChip>Score</ChainChip>
  <span className="text-ink-500">→</span>
  <ChainChip>Nữ-first</ChainChip>
  <span className="text-ink-500">→</span>
  <ChainChip dimmed>W</ChainChip>
  <span className="text-ink-500">→</span>
  <ChainChip dimmed>PP</ChainChip>
  <span className="text-ink-500">→</span>
  <ChainChip dimmed>(G+A+B)</ChainChip>
  <span className="text-ink-500">→</span>
  <ChainChip dimmed>TA+Dr ít hơn</ChainChip>
  <span className="text-ink-500">→</span>
  <ChainChip dimmed>A→Z</ChainChip>
</div>
```

Also remove the now-unused `import { TIEBREAKER_REST } from '@/lib/tiebreakers';` at line 6 if no other usage remains. Verify by searching the file for `TIEBREAKER_REST`.

- [ ] **Step 4: Rewrite the bullet list under the chain**

Replace the `<ul>` at `app/faq/page.tsx:133-138` with:

```tsx
<ul className="list-disc space-y-2 pl-5 font-sans text-base leading-relaxed text-ink-700">
  <li><strong>Nữ-first</strong>: khi hai đĩa thủ cùng Score, đĩa thủ nữ xếp trên đĩa thủ nam.</li>
  <li>Sau đó xét theo thứ tự: <strong>W</strong> (trận thắng) → <strong>PP</strong> (điểm tham gia) → <strong>G+A+B</strong> (tổng đóng góp tấn công + phòng thủ).</li>
  <li>Nếu vẫn hòa: <strong>ít TA+Dr hơn xếp trên</strong> (ưu tiên chơi sạch).</li>
  <li>Cuối cùng: thứ tự bảng chữ cái theo tên (A→Z) — đảm bảo hạng luôn được phân định.</li>
  <li><strong>King / Queen</strong>: cuối mùa, đĩa thủ nam có Score cao nhất được trao danh hiệu King, đĩa thủ nữ cao nhất là Queen. Danh hiệu được lưu lại khi mùa kết thúc.</li>
  <li><strong>MVP của trận</strong>: đĩa thủ có Score cao nhất trong hai đội. Khi hòa, dùng chuỗi tiêu chí phụ tương tự (Nữ-first → W → PP → (G+A+B) → ít TA+Dr → A→Z).</li>
</ul>
```

- [ ] **Step 5: Update the MVP FAQ details entry**

Find the `<details>` block whose `<summary>` is `MVP của trận được tính thế nào?` and replace its inner `<p>` with:

```tsx
<p className="mt-2 font-sans text-base leading-relaxed text-ink-700">
  Cầu thủ có MatchScore cao nhất giữa hai đội trong trận đó. Khi hòa, áp dụng chuỗi tiêu chí phụ: Nữ-first → W → PP → (G+A+B) → ít TA+Dr → A→Z.
</p>
```

- [ ] **Step 6: Run the FAQ test to confirm GREEN**

Run: `npx vitest run app/faq/__tests__/page.test.tsx`
Expected: All four FAQ tests pass.

- [ ] **Step 7: Commit**

```bash
git add app/faq/page.tsx app/faq/__tests__/page.test.tsx
git -c commit.gpgsign=false commit -m "docs(faq): describe new tiebreaker chain with G+A+B sum and clean-play tail"
```

---

## Task 7: Update `CLAUDE.md`

**Files:**
- Modify: `CLAUDE.md` (the "Tiebreaker chain (canonical, shared)" paragraph in the Score formula section)

- [ ] **Step 1: Replace the canonical-chain paragraph**

Find this paragraph in `CLAUDE.md` (search for `Tiebreaker chain (canonical, shared)`):

> **Tiebreaker chain (canonical, shared):** `[primary] → Female-first → W → PP → G → A → B`. Implemented in `lib/tiebreakers.ts:compareTiebreaker`. Every leaderboard surface uses this chain; only `[primary]` differs (Score for season + King/Queen, MatchScore for MVP + game-detail team table, the stat itself for home Top G/A/B/W/PP panels). When the primary key is one of `{W, PP, G, A, B}`, callers pass `skipKeys: [key]` to omit it from the rest. The game-detail team table also passes `skipKeys: ['w']` because all players on a team share the same W (no-op on that surface).

Replace it with:

> **Tiebreaker chain (canonical, shared):** `[primary] → Female-first → W → PP → (G+A+B) → -(TA+Dr) → Alpha(name)`. Implemented in `lib/tiebreakers.ts:compareTiebreaker`. Every leaderboard surface uses this chain; only `[primary]` differs (Score for season + King/Queen, MatchScore for MVP + game-detail team table, the stat itself for home Top-G/A/B/PP/W panels). `TiebreakerStatKey` is `'w' | 'pp' | 'gab'`. When the primary key is one of those, callers pass `skipKeys: [key]` to omit it from the rest. Home Top-G/A/B panels pass `skipKeys: ['gab']` so the sum step does not re-count the primary stat. The tail steps `-(TA+Dr)` (ASC, cleaner play ranks higher) and `Alpha(name)` (Vietnamese `Intl.Collator`) are deterministic finalizers — never skipped, never tied. The game-detail team table also passes `skipKeys: ['w']` because all players on a team share the same W (no-op on that surface).

- [ ] **Step 2: Commit**

```bash
git add CLAUDE.md
git -c commit.gpgsign=false commit -m "docs(CLAUDE.md): document new tiebreaker chain shape"
```

---

## Task 8: Final verification

- [ ] **Step 1: Run the full test suite**

Run: `npm test`
Expected: All tests pass. No new failures.

- [ ] **Step 2: Run TypeScript check**

Run: `npx tsc --noEmit`
Expected: No errors.

- [ ] **Step 3: Run lint**

Run: `npm run lint`
Expected: Clean.

- [ ] **Step 4: Smoke-check the home page and FAQ in dev**

Run: `npm run dev` and open:
- `http://localhost:3000/` — leaderboard renders, King/Queen panel correct, Top-G/A/B/PP/W panels populated.
- `http://localhost:3000/faq` — chain chip row reads `Score → Nữ-first → W → PP → (G+A+B) → TA+Dr ít hơn → A→Z`. Bullet list under it matches the new wording. MVP FAQ entry reads `Nữ-first → W → PP → (G+A+B) → ít TA+Dr → A→Z`.

Stop the dev server (`Ctrl+C`) when done.

- [ ] **Step 5: Confirm git log shows the expected commit chain**

Run: `git log --oneline -10`
Expected: 7 commits (one per task) since the spec commit `e89d7e0`.

---

## Self-review notes

1. **Spec coverage** — Every acceptance criterion in the spec is covered:
   - AC1 (`lib/tiebreakers.ts` new shape) — Task 1.
   - AC2 (five callers updated) — Tasks 2, 3, 4, 5.
   - AC3 (Top-G/A/B `skipKeys: ['gab']`) — Task 5 Step 2.
   - AC4 (FAQ chain chip row + bullets) — Task 6.
   - AC5 (CLAUDE.md updated) — Task 7.
   - AC6 (existing tests pass; new tests cover tail) — Task 1 Step 1 covers Vietnamese collation, taDrop tail, skip-key behavior.
   - AC7 (`npm run lint`, `npx tsc --noEmit`, `npm test` clean) — Task 8.
2. **Placeholder scan** — No `TBD`/`TODO`/"implement later" remain. All steps include exact code or exact commands.
3. **Type consistency** — `TiebreakerRow` fields (`primary`, `female`, `w`, `pp`, `gab`, `taDrop`, `name`) used identically across Tasks 1-5. `TiebreakerStatKey` narrowed to `'w' | 'pp' | 'gab'` and used consistently. `nameCollator` Vietnamese locale used in Task 1 and asserted in Task 1 tests + smoke-checked in Task 8.
4. **TDD discipline** — Task 1 and Task 6 are explicit RED → GREEN cycles. Tasks 2-5 are mechanical refactors whose correctness is guaranteed by the shared `compareTiebreaker` tests in Task 1 plus `npx tsc --noEmit`.
