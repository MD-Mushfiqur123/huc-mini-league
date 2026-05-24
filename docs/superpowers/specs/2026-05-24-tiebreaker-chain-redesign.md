# Tiebreaker chain redesign

**Date:** 2026-05-24
**Status:** Approved, ready for implementation
**Touches:** `lib/tiebreakers.ts`, `lib/leaderboard.ts`, `lib/mvp.ts`, `components/MatchOverview.tsx`, `app/page.tsx`, `app/faq/page.tsx`, tests, CLAUDE.md

## Motivation

The current tiebreaker chain — `[primary] → Female-first → W → PP → G → A → B` — treats G, A, and B as three independent levels at the tail. In practice, by the time the chain reaches them, two players are already tied on Score, gender, wins, and points-played; splitting "impact" into three further single-stat steps adds noise without changing meaningful outcomes.

Two implications need an explicit answer:

1. **G/A/B individually vs combined.** Goals, assists, and blocks all measure on-field contribution. Treating them as one combined "impact" step (`G + A + B`) reflects the league's mental model better than ranking by goals-then-assists-then-blocks.
2. **PP relative to G+A+B.** PP rewards attendance; G+A+B rewards in-game impact. HUC prioritizes attendance — showing up consistently outranks producing more per appearance — so PP stays ahead of the combined impact step.

This redesign also adds a clean-play tiebreaker (fewer `TA + Drop`) and an alphabetical fallback so ranks are always fully resolved instead of leaving genuine ties.

## Final chain

```
Score → Female-first → W → PP → (G+A+B) → -(TA+Dr) → Alpha(name)
```

| Step | Direction | Reason |
|---|---|---|
| Score (primary) | DESC | Existing canonical primary. For non-season surfaces, this slot becomes MatchScore (MVP) or the surfaced stat (home Top-G/A/B/PP/W panels). |
| Female-first | bool | Women rank ahead on tie. League identity rule. |
| W | DESC | Team success. Existing. |
| PP | DESC | Attendance signal. Existing. |
| **G + A + B** | DESC | New combined "impact" step. Simple sum, no weighting. Replaces three separate G/A/B levels. |
| **-(TA + Dr)** | ASC | New. Cleaner play ranks higher. STL deliberately excluded — already in Score formula and too rare to add signal here. |
| **Alpha(name)** | ASC | New deterministic finalizer. Uses `Intl.Collator('vi', { sensitivity: 'variant' })` for Vietnamese ordering — `variant` distinguishes tone-only differences (e.g. `Linh` vs `Lĩnh`) so no two players collate equal. |

Removed from chain: separate G, A, B levels (subsumed by sum). STL and Callahans stay out — both already affect Score, and adding them at the tail would amplify their weight twice.

## Code shape

### `lib/tiebreakers.ts`

```ts
export type TiebreakerRow = {
  primary: number;
  female: boolean;
  w: number;
  pp: number;
  gab: number;        // g + a + b, precomputed by caller
  taDrop: number;     // ta + drop, precomputed by caller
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
  if (a.taDrop !== b.taDrop) return a.taDrop - b.taDrop;  // ASC: fewer mistakes wins
  return nameCollator.compare(a.name, b.name);            // ASC: deterministic finalizer
}
```

### `skipKeys` semantics

`skipKeys` only applies to the `TIEBREAKER_REST` chain (`w`, `pp`, `gab`). The tail steps (`-(TA+Dr)`, `Alpha`) are never skipped — they are deterministic finalizers, not ranking criteria the caller might also be using as the primary.

Caller policy:

- **Season leaderboard / King / Queen** — primary is Score. No skip.
- **MVP (per-match)** — primary is MatchScore. No skip.
- **Game-detail team table** — primary is MatchScore. Pass `skipKeys: ['w']` (every player on the same team shares W; the skip is a no-op but documents intent).
- **Home Top-W panel** — primary is W. Pass `skipKeys: ['w']`.
- **Home Top-PP panel** — primary is PP. Pass `skipKeys: ['pp']`.
- **Home Top-G / Top-A / Top-B panels** — primary is the individual stat. Pass `skipKeys: ['gab']` to avoid the sum re-applying the primary's weight.

### Caller updates (mechanical)

- `lib/leaderboard.ts` `sortLeaderboard` — build row as `{ primary: score, female, w, pp, gab: g+a+b, taDrop: ta+d, name }`.
- `lib/mvp.ts` `deriveMatchMvp` — same precomputation against per-match stats.
- `components/MatchOverview.tsx` — same.
- `app/page.tsx` — six home panel sorts (Top-G, Top-A, Top-B, Top-W, Top-PP, Top-PD-related King/Queen panel) updated to new row shape + `skipKeys` per above.

### Tests

- `lib/__tests__/tiebreakers.test.ts` — full rewrite. Cover:
  - All-tied through PP → `gab` decides
  - All-tied through `gab` → `taDrop` ASC decides
  - All-tied through `taDrop` → Vietnamese alpha decides (include tones: e.g. `Đăng` vs `Đặng` vs `Dũng`)
  - `skipKeys: ['gab']` causes sum to be ignored
  - `skipKeys: ['w']`, `skipKeys: ['pp']` behave as before
- `app/faq/__tests__/page.test.tsx` — update chip-row assertion to new sequence.

## FAQ copy updates (`app/faq/page.tsx`)

### Chain chip row

Replace the `TIEBREAKER_REST.map` block with explicit chips:

```
Score → Nữ-first → W → PP → (G+A+B) → ít TA+Dr hơn → A→Z
```

The combined-sum step and tail use the same dimmed-chip style; only Score keeps the highlighted style.

### Bullet rewrite

Replace the current bullet:

> Sau Score và Nữ-first, lần lượt xét: W (số trận thắng), PP (số điểm tham gia), G, A, B.

with:

- **Nữ-first** — khi hòa Score, đĩa thủ nữ xếp trên đĩa thủ nam.
- Sau đó xét theo thứ tự: **W** (trận thắng) → **PP** (điểm tham gia) → **G+A+B** (tổng đóng góp).
- Nếu vẫn hòa: **ít TA+Dr hơn xếp trên** (ưu tiên chơi sạch).
- Cuối cùng: thứ tự bảng chữ cái theo tên (A→Z).

### MVP bullet

Update the "MVP của trận" line — replace the tail `W → PP → G → A → B` with `W → PP → (G+A+B) → ít TA+Dr → A→Z`.

### MVP FAQ entry

Same chain rewrite in the "MVP của trận được tính thế nào?" `<details>` block.

## CLAUDE.md update

Replace the "Tiebreaker chain (canonical, shared)" paragraph with:

> **Tiebreaker chain (canonical, shared):** `[primary] → Female-first → W → PP → (G+A+B) → -(TA+Dr) → Alpha(name)`. Implemented in `lib/tiebreakers.ts:compareTiebreaker`. Every leaderboard surface uses this chain; only `[primary]` differs (Score for season + King/Queen, MatchScore for MVP + game-detail team table, the stat itself for home Top-G/A/B/PP/W panels). `TiebreakerStatKey` is `'w' | 'pp' | 'gab'`. When the primary key is one of those, callers pass `skipKeys: [key]` to omit it from the rest. Home Top-G/A/B panels pass `skipKeys: ['gab']` so the sum does not re-count the primary stat. The tail steps `-(TA+Dr)` and `Alpha(name)` are deterministic finalizers — never skipped.

## Migration / data

No DB schema change. No data migration. Only code + docs.

## Out of scope

- Reweighting `G + A + B` (e.g. `2G + A + B`). Considered, rejected — simple sum chosen.
- Adding C (callahans) to the tail. Rejected — already 2x in Score formula.
- Adding STL to the tail. Rejected — already subtracted in Score formula.
- Surfacing the new `(G+A+B)` and `(TA+Dr)` aggregates as their own leaderboard columns. Possible later, not part of this change.
- Tie-bucket display semantics (`1, 1, 3` style co-ranking). The new alpha finalizer eliminates real ties, so display logic stays linear `1, 2, 3, ...`.

## Acceptance criteria

1. `lib/tiebreakers.ts` exports the new shape; `compareTiebreaker` implements the full chain.
2. All five callers (`leaderboard`, `mvp`, `MatchOverview`, `app/page.tsx`, FAQ) build rows with the new field set.
3. Home Top-G/A/B panels pass `skipKeys: ['gab']`.
4. FAQ chain chip row + bullets reflect the new chain.
5. CLAUDE.md canonical-chain paragraph updated.
6. Existing tests pass; new test file covers all new tail behaviors including Vietnamese collation.
7. `npm run lint`, `npx tsc --noEmit`, and `npm test` all clean.
