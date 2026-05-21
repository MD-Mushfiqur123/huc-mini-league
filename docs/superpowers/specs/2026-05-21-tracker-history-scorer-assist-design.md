# Tracker History: Scorer/Assist Display + Callahan TA Prompt

**Date:** 2026-05-21
**Status:** Approved

## Problem

The live tracker point-history list (`Tracker.tsx:716`) currently shows only `Điểm N` + a `GOAL/CAL TURTLE/DRAGON` chip. A ref auditing the log cannot tell who scored or assisted without opening each point in edit mode. Separately, Callahan goals currently commit with no opponent TA recorded — the disc that was intercepted is invisible to the stat ledger.

## Goals

1. Surface scorer and assister on every history row so a ref can verify the log at a glance.
2. On Callahan goals, prompt the user to pick the opponent who threw the intercepted disc, recording one TA against that opponent.
3. Display the Callahan thrower in the history row alongside the scorer.

## Non-goals

- No schema change. Callahan-thrower is derived from existing `tallies` on read.
- No change to scoring formula, validation rules, or outbox sync.
- No backfill for pre-existing Callahan points missing a recorded TA — they continue to render without a thrower on line 2.

## Design

Two changes, both confined to `app/admin/tran-dau/[matchId]/track/Tracker.tsx`.

### 1. Callahan TA prompt (new phase)

Add a new variant to the `Phase` discriminated union:

```ts
| { kind: 'CALLAHAN_PROMPT'; scorer: string; scorerTeam: 'green' | 'red'; activePoint: ActivePoint }
```

Flow:

- `ACTIVE_POINT` → tap `G` on a player → `GOAL_PROMPT` (unchanged)
- In `GOAL_PROMPT`, the `⚡ Callahan` button no longer calls `commit(null, true)` directly. It transitions to `CALLAHAN_PROMPT` with the scorer + team captured.
- `CALLAHAN_PROMPT` renders a UI mirroring `BLOCK_PROMPT` / `THROWAWAY_PROMPT`:
  - Yellow header banner: `CALLAHAN — <scorerName> (TURTLE/DRAGON)`
  - Heading: `Ai mất đĩa?` (mirrors `BLOCK_PROMPT` copy)
  - Grid of the opposing line's 5 players
  - `Quay lại điểm` ghost button to return to `ACTIVE_POINT`
- Picking an opponent: `applyTap(tallies, opponent, 'ta', +1)` then `commitPoint(activePointWithTA, scorer, scorerTeam, null, true)`.

Validation: `validatePointInput` already accepts callahan with opponent `ta>0` — it only forbids opponent `a===1`. No changes needed.

### 2. History row markup

`History` component gains a `roster: RosterEntry[]` prop, passed from `Tracker` via `initial.roster`.

Per-point derivation:

```ts
const scorer   = Object.entries(p.tallies).find(([, t]) => t.g === 1)?.[0] ?? null;
const assister = Object.entries(p.tallies).find(([, t]) => t.a === 1)?.[0] ?? null;
const thrower  = p.is_callahan
  ? Object.entries(p.tallies).find(
      ([pid, t]) =>
        t.ta > 0 &&
        (p.scoring_team === 'green'
          ? p.participants_red.includes(pid)
          : p.participants_green.includes(pid)),
    )?.[0] ?? null
  : null;
```

Row layout (button preserves edit-on-tap):

```
┌──────────────────────────────────────────────────────┐
│ Điểm 3                          [GOAL DRAGON]        │  ← line 1 (existing)
│ G Khánh · A Bruce                                    │  ← line 2 (new, goal)
└──────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────┐
│ Điểm 7                          [CAL TURTLE]         │  ← line 1
│ ⚡ G Khánh · TA Sơn                                   │  ← line 2 (callahan)
└──────────────────────────────────────────────────────┘
```

Line-2 styling: `font-sans text-[11px] font-medium text-ink-500 mt-1`. Labels `G` / `A` / `TA` in `font-extrabold text-ink-900`. Player names same weight as labels. The `⚡` glyph reuses the existing emoji from `GOAL_PROMPT`.

If `scorer` is null (no point should reach this state given validation, but defensive), line 2 is omitted.

## Edge cases

- **Pre-existing callahan points (no TA recorded):** `thrower` resolves to `null`; line 2 renders as `⚡ G Khánh` with no thrower segment.
- **Multiple opponent TAs on a callahan point:** the derivation picks the first match in `Object.entries` order. Acceptable — in practice, a callahan point's TAs come from the intercepted throw plus (rarely) earlier turnovers in the same possession; misattribution is cosmetic and the edit modal can correct it.
- **Goal with no assist recorded** (e.g. legacy data): line 2 renders as `G Khánh`.

## Files touched

- `app/admin/tran-dau/[matchId]/track/Tracker.tsx`
  - Add `CALLAHAN_PROMPT` to `Phase` union
  - Rewire `⚡ Callahan` button in `GOAL_PROMPT` to transition instead of commit
  - Add `CALLAHAN_PROMPT` render branch
  - Add `roster` prop to `History`, derive scorer/assister/thrower, render line 2

No changes to: `lib/idb/db.ts`, `lib/idb/outbox.ts`, `lib/points.ts`, `lib/db.ts`, `app/api/matches/[matchId]/points/route.ts`, schema, or seed data.

## Testing

Manual smoke (browser):

1. Start a new point, score a normal goal with an assist → history row shows `G <name> · A <name>`.
2. Score a normal goal, skip assist (tap a teammate that wasn't on the line is impossible — every goal currently has assist or is callahan; this case maps to legacy data only) — verify no crash.
3. Score a callahan → `CALLAHAN_PROMPT` appears with opposing line → pick opponent → history row shows `⚡ G <name> · TA <name>`, and the opponent's TA tally increments in the per-player stat tables.
4. Edit a callahan point → flow re-enters `ACTIVE_POINT` with prior tallies preserved → re-commit produces the same TA without double-counting.
5. Undo on a point that included pre-commit TAs followed by callahan: verify `lastEvent` restores correctly.

No new unit tests required — derivation is pure read logic and validation paths are unchanged.
