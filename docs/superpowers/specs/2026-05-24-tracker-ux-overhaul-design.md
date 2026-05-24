# Live Tracker UX/UI Overhaul — Design

**Date:** 2026-05-24
**Scope:** `app/admin/tran-dau/[matchId]/track/Tracker.tsx` and its child phases.

## Motivation

First-wave volunteer feedback on the live tracker:

1. Per-player stat cluster is too busy — 6 stat buttons + name + sub = 8 tap targets per row.
2. Paired buttons (G/A, B/TA) are redundant — tapping G already prompts for assist.
3. Buttons are too small for fast-paced live use.
4. Scrolling through names during play is a friction point.

Goal: shrink the active-point surface so the scorekeeper can record events with confidence and fewer mis-taps, without losing any stat fidelity or undo affordance.

## Locked decisions

| Topic | Decision |
|---|---|
| Layout direction | Action-first |
| Actions | **SCORE · TA · DR · ST · Cal** (5 buttons, Cal far right to avoid accidental taps) |
| Bar position | Center, between TURTLE and DRAGON tile blocks |
| Player tiles | 3-col pill grid per team, alphabetical L→R T→B at point start; mid-point subs preserve slot position (replace at same index, no re-sort) — protects scorekeeper muscle memory |
| Sub trigger | Long-press a player tile during ACTIVE_POINT |
| Per-tile counters | None during active point (review screen + history own totals) |
| Chain handling | Guided wizard — armed action highlights, ineligible tiles dim, picked tiles show ✓ |
| Mode persistence | Reset to IDLE chain step after each commit |
| TA entry order | Thrower-first; block credit optional via SKIP tile |
| SCORE flow | Requires assist; no SKIP tile — unassisted goals use Cal |
| Callahan | Explicit `Cal` action, independent chain from `SCORE` |
| Confirmation | Hybrid — blocking REVIEW_POINT for SCORE/Cal (point-closing), 3s inline toast with Undo for TA/DR/ST |
| Cooldown lock (current 5s per-stat) | Dropped — action-first model makes accidental same-stat re-fire near-impossible |
| Pulse highlight | Kept; flashes the player name tile after stamps and on undo |
| Sub-in badge | Small `↔` badge on tiles of players who entered via mid-point sub (cleared on point commit) |

## Phase machine reshape

**Today** (8 top-level phases):

```
IDLE | LINE_SELECT | ACTIVE_POINT
| GOAL_PROMPT | CALLAHAN_PROMPT | ASSIST_PROMPT | BLOCK_PROMPT | THROWAWAY_PROMPT
| REVIEW_POINT
```

**New** (4 top-level phases — prompt phases fold into ACTIVE_POINT.chain):

```
IDLE | LINE_SELECT | ACTIVE_POINT | REVIEW_POINT
```

`ACTIVE_POINT` gains a `chain` substate:

```ts
type ActivePoint = {
  kind: 'ACTIVE_POINT';
  lineGreen: string[];
  lineRed: string[];
  participantsGreen: string[];
  participantsRed: string[];
  tallies: Record<string, Tally>;
  eventStack: TallyEvent[];
  chain: ChainState;
};

type ChainState =
  | { step: 'idle' }
  | { step: 'pick_scorer'; action: 'score' }
  | { step: 'pick_assist'; scorer: string; scorerTeam: 'green' | 'red' }
  | { step: 'pick_call_scorer' }
  | { step: 'pick_call_thrower'; scorer: string; scorerTeam: 'green' | 'red' }
  | { step: 'pick_thrower' }                          // TA
  | { step: 'pick_block'; thrower: string; throwerTeam: 'green' | 'red' }
  | { step: 'pick_solo'; action: 'dr' | 'st' };
```

The previous prompt phases (`GOAL_PROMPT`, etc.) disappear from the top-level union. Visual differences across chain steps are driven by `chain.step` inside the single ACTIVE_POINT render branch.

## Component split

`Tracker.tsx` is currently 1071 LOC. The overhaul splits it into focused units:

| File | Responsibility |
|---|---|
| `Tracker.tsx` | Top-level phase machine; IDLE / LINE_SELECT / REVIEW_POINT render branches; outbox + IDB plumbing. |
| `ActivePoint.tsx` | ACTIVE_POINT render: composes ScoreHeader + TileGrid (TURTLE) + ActionBar + TileGrid (DRAGON) + Toast. Owns `chain` state transitions via the reducer. |
| `components/tracker/ActionBar.tsx` | 5-button strip. Props: `armed`, `onAction`. Renders armed/dim states. |
| `components/tracker/TileGrid.tsx` | 3-col pill grid per team. Props: `team`, `line` (ordered pid array — caller controls order; component renders as-is), `roster`, `eligible`, `selected`, `dim`, `subbedIn` (set of pids that entered via mid-point sub), `showSkip`, `onTap`, `onLongPress`. Caller alpha-sorts `line` at point start; sub swaps preserve index, so no re-sort mid-point. |
| `components/tracker/SubPicker.tsx` | In-place bench picker that replaces the team's TileGrid during sub flow. |
| `components/tracker/ChainSubtitle.tsx` | Single-line guidance text driven by `chain.step` + current picks. |
| `components/tracker/CommitToast.tsx` | 3s auto-dismissing toast with Undo button. Used for TA/DR/ST commits. |
| `lib/tracker-chain.ts` | Pure reducer: `(chain, input) => { next } \| { commit } \| { invalid }`. No React, no IDB. |

Reused unchanged: `lib/tracker-stamps.ts`, `lib/idb/db.ts`, `lib/idb/outbox.ts`, `lib/scoring.ts`, `lib/mvp.ts`, server `POST /api/matches/[id]/points`.

## Chain reducer interface

```ts
type ChainInput =
  | { kind: 'arm'; action: 'score' | 'ta' | 'dr' | 'st' | 'cal' }
  | { kind: 'tile'; pid: string; team: 'green' | 'red' }
  | { kind: 'skip' }
  | { kind: 'back' }
  | { kind: 'cancel' };

type ChainOutcome =
  | { kind: 'next'; chain: ChainState }
  | { kind: 'commit'; payload: CommitPayload; chain: { step: 'idle' } }
  | { kind: 'invalid' };

type CommitPayload =
  | { kind: 'goal'; scorer: string; scorerTeam: 'green' | 'red'; assist: string | null }
  | { kind: 'callahan'; scorer: string; scorerTeam: 'green' | 'red'; thrower: string }
  | { kind: 'turnover'; thrower: string; throwerTeam: 'green' | 'red'; defender: string | null }
  | { kind: 'solo'; action: 'dr' | 'st'; pid: string };

function advance(chain: ChainState, input: ChainInput): ChainOutcome;
```

Pure function. Drives every chain transition; the React layer only reads its output.

Mapping `CommitPayload` → outbox `POST` op uses the existing `buildPairedStamps` helper from `lib/tracker-stamps.ts` (no server-side change).

## UI behaviors

### IDLE (action bar visible, no action armed)

- Same as today's IDLE within ACTIVE_POINT: action bar idle, all tiles default, no subtitle.
- Long-press on any on-field tile → opens SubPicker for that team.

### Action armed (e.g. SCORE tapped)

- Armed button → yellow fill + thick black border.
- Other action buttons → 30% opacity (dim).
- Subtitle: "SCORE → who scored?"
- All player tiles eligible.
- Cancel button (`↶ Huỷ`) appears bottom of tile area.

### Picking continuation (e.g. assist after scorer chosen)

- Subtitle updates: "Giang ✓ · who assisted?".
- Scorer tile becomes `selected` (solid black border, inverted fill).
- Same-team teammates remain eligible.
- Opposite team dims to 25% (`dim` variant). Taps on dim tiles silently ignored.
- SKIP tile appears inline with eligible team grid (block step only). Dashed border, neutral fill, label "SKIP (no B)".
- Bottom row: `↶ Back` (rewinds one chain step) + `✕ Huỷ` (returns chain to `idle`, no commit).

### Commit

- SCORE / Cal → REVIEW_POINT phase (blocking screen, today's behaviour, refit to new tile grid). Undo + Tiếp tục.
- TA → CommitToast (3s, auto-dismiss). Action bar remains idle and immediately tappable.
- DR / ST → CommitToast (3s).
- All commits: pulse animation on stamped player names; outbox enqueue same as today.

### Long-press → SubPicker

- Available only when `chain.step === 'idle'`. During an armed chain, long-press is rejected.
- Tile grid for the long-pressed player's team is replaced by bench grid in-place. Other team's tile grid stays mounted.
- Tap a bench player → swap (existing `subEvent` logic in `eventStack`). The new pid takes the **same index** in the `line` array as the player they replaced — alpha order is intentionally not re-applied mid-point so the scorekeeper's spatial muscle memory is preserved.
- Cancel returns to the original team grid.
- **Sub-in badge:** the newly-on tile renders a small `↔` badge (top-right corner, ~16px, black circle white glyph) for the duration of the current point. Marks the player as "entered mid-point" so the scorekeeper can sanity-check stat assignments. Cleared automatically when the point commits and the next point's IDLE starts (badge state is scoped to ACTIVE_POINT and not persisted).
- Sub-undo (via active-point Back / undo-tap on `sub` eventStack entry) removes the badge from the player who was subbed in and restores the original player to the line without a badge.

### Cancel mid-chain vs Back

- `↶ Back` pops one chain step. Selected scorer/thrower cleared; armed action retained. Only visible step 2+.
- `✕ Huỷ` resets chain to `{ step: 'idle' }`. No stamps applied, no commit. Visible from step 1.

### Ineligible tap

- Silent rejection (no toast, no haptic). Absence of pulse signals the rejection. Same precedent as today's cooldown lock.

### REVIEW_POINT (SCORE / Cal only)

- Layout reused from today, re-skinned to use new TileGrid (read-only, `dim` for non-line players, `selected` for stamped).
- Per-player tallies displayed on read-only tile (only place per-tile counters appear).
- Undo deletes the just-committed point + clears stamps + restores chain to `{ step: 'idle' }`.
- Tiếp tục advances to next-point IDLE.

### CommitToast (TA / DR / ST)

- Position: docked below the score header (top of content area), full-width. Does not overlap the action bar; the bar stays tappable throughout.
- Color: red for TA, neutral grey for DR/ST.
- Body: `✓ TA · Sáu · B: Quang` (or `(no block)`).
- Right side: `↶ Undo` button.
- Progress bar shows the 3s countdown.
- **Undo semantics:** TA/DR/ST stamps live in the active point's `tallies` + `eventStack` — they do **not** produce a standalone outbox op. Undo reverses the stamps locally via `applyTap(-1)` for each stamp and pops the corresponding `eventStack` entry (same primitive as today's `↶ Undo thao tác cuối` button).
- Auto-dismiss after 3s. Multiple toasts in quick succession: latest replaces previous (one toast at a time; previous auto-commits on replacement).

## Cooldown removal

The current 5s per-`${pid}:${statKey}` lock exists to absorb double-taps on per-row stat buttons. The new model removes this need:

- Each event requires explicit action-arm + tile-tap (2 taps minimum). Double-arming or double-tile-tapping a chain that has already advanced lands on a different step and reduces to the `invalid` branch.
- `cooldowns: useRef<Map>` and helpers `setCooldown` / `isLocked` / `clearCooldown` are removed.

## Visual feedback summary

| Visual | Trigger | Today | New |
|---|---|---|---|
| Pulse on player name | Stamp commit | yes | yes |
| Pulse on stat-button cell | Stamp commit | yes | removed (no per-stat cells) |
| Tile selected (✓) | Mid-chain scorer/thrower pick | n/a | yes |
| Tile dim | Mid-chain ineligible team | n/a | yes |
| Action button armed glow | Action tap | n/a | yes |
| Action button dim | Other actions while one armed | n/a | yes |
| Subtitle text | Chain step | n/a | yes |
| CommitToast | TA/DR/ST commit | n/a | yes |

## Out-of-scope

- Stat formula changes — `Score = PD/2 + G + A + B − (TA + D)/2 − STL + 2C` stays untouched.
- Server contract for `POST /api/matches/[id]/points` — unchanged.
- Tracker history surface (`History` component in IDLE) — keep current layout; minor restyle deferred.
- LINE_SELECT phase — keeps current 2-col `LineGrid` (roster picker context differs from on-field active-point view).
- IDB / outbox / service worker / background sync — all unchanged.
- Public match-detail page (`/tran-dau/[matchId]`) — read-only, no changes.
- Tablet layout — inherits desktop ≥768px as today.
- Dark mode — still out.

## Testing

### Pure layer

- `lib/__tests__/tracker-chain.test.ts` — every transition: SCORE→scorer→assist, Cal→scorer→thrower, TA→thrower→defender, TA→thrower→skip-block, DR solo, ST solo, Back rewinds correctly, Cancel returns to idle, ineligible inputs return `invalid`. Skip from `pick_assist` returns `invalid` (assist mandatory; unassisted goal = Callahan).
- `lib/__tests__/tracker-stamps.test.ts` — existing tests untouched.

### Component layer (jsdom)

- `ActionBar.test.tsx` — renders 5 buttons in correct order; armed prop highlights one; non-armed dim at 30%.
- `TileGrid.test.tsx` — renders tiles in the order of the `line` prop (no internal re-sort); long-press fires after configured threshold; variant classes applied correctly; sub-in badge renders only for pids in `subbedIn` prop.
- `tracker-line-order.test.ts` — alpha sort helper handles Vietnamese diacritics; sub swap on `line` array preserves the replaced player's index (positional muscle-memory invariant).
- `CommitToast.test.tsx` — auto-dismisses after 3s; Undo fires the callback inside window; dismiss clears the timer.
- `ActivePoint.test.tsx` — integration: arm SCORE → tap scorer → tap assist → REVIEW_POINT mounted with correct payload; arm TA → tap thrower → SKIP → toast appears.

### Manual smoke

Mobile viewport, 7-vs-7 dummy roster:

1. SCORE + assist → REVIEW Undo → REVIEW Tiếp tục.
2. SCORE + skip-assist.
3. Cal flow end-to-end.
4. TA + block credit → toast Undo inside 3s.
5. TA + skip-block → toast auto-dismiss.
6. DR solo → toast.
7. ST solo → toast.
8. Sub mid-point via long-press → back to ACTIVE_POINT continues correctly; subbed-in tile shows `↔` badge; subbed-in player occupies the **same grid slot** as the player they replaced (no alpha re-sort); badge clears at next point and the next point's line re-alpha-sorts.
9. Cancel mid-chain returns to IDLE-armed-bar.
10. Back mid-chain rewinds one step.
11. Tap action while toast still visible — toast should not block.
