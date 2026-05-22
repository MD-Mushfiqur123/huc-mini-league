# Tracker UX: Review Phase, Pulse Highlights, Cooldown Lock

**Date:** 2026-05-22
**Status:** Approved

## Problem

The live tracker (`app/admin/tran-dau/[matchId]/track/Tracker.tsx`) has three usability issues during live recording on a phone:

1. **Rapid accidental double-taps** on stat buttons commit duplicate stamps before the user notices.
2. **No visual feedback** when a stat increments — the only signal is a small number appearing next to the button label, easy to miss under glare or quick play.
3. **Goal taps end the point immediately**, leaving no review window. If the wrong scorer or assister was picked, the only recovery is `Làm lại điểm cuối` from the IDLE history list — costlier and less obvious than an inline undo.

## Goals

1. After a goal commit, show a review phase that lets the user undo the just-committed point as a single paired action, restoring the in-progress active-point state.
2. Provide a 1s pulse highlight on any stat-button cell whose tally just changed — green for increment, red for decrement.
3. Apply a 5s cooldown per `(player_id, stat_key)` on ACTIVE_POINT stat buttons to suppress rapid accidental re-taps. No visual lock state — silent ignore relies on the absence of a pulse to signal "tap did not register."

## Non-goals

- No schema change. No outbox op-kind change. Existing `POST` / `DELETE { target: 'last' }` cover all paths.
- No cooldown on prompt-resolution tiles (GOAL/ASSIST/BLOCK/THROWAWAY/CALLAHAN prompts), LINE_SELECT tiles, sub picker, or history controls — these are deliberate flows.
- No per-stamp granular undo in review. The goal commit is one paired action; one undo reverts the whole group (G+A, or G+C+TA for Callahan).
- No PATCH-style edits from review. Undo = DELETE last + return to ACTIVE_POINT. Edits to a finalized point remain a separate flow via `editingPointNumber`.
- No change to edit-mode commit flow. Editing an existing point skips the review phase and returns to IDLE directly.
- No backfill or migration. Behavior change applies to new commits only.

## Design

All changes confined to:

- `app/admin/tran-dau/[matchId]/track/Tracker.tsx` (state machine, render, handlers)
- `app/globals.css` (two keyframe animations)
- New helper `lib/tracker-stamps.ts` (stamp + paired-event builders, extracted from `Tracker.tsx`)
- New tests under `lib/__tests__/tracker-stamps.test.ts` and component-level smoke in `app/admin/tran-dau/[matchId]/track/__tests__/Tracker.test.tsx`

### 1. State machine: new `REVIEW_POINT` phase

Add a new variant to the `Phase` discriminated union:

```ts
| {
    kind: 'REVIEW_POINT';
    committedPointNumber: number;
    scorerTeam: 'green' | 'red';
    activePointSnapshot: ActivePoint;
    pairedStamps: TallyEvent[];
  }
```

`activePointSnapshot` is a deep-equal copy of the `ACTIVE_POINT` phase value taken **before** `commitPoint` applies its goal/assist/Callahan stamps. It carries `lineGreen`, `lineRed`, `participantsGreen`, `participantsRed`, pre-commit `tallies`, and `lastEvent`. Used to restore ACTIVE_POINT on undo.

`pairedStamps` is the ordered list of stamps the commit applied:

- Goal w/ assist → `[{pid: scorer, key: 'g'}, {pid: assister, key: 'a'}]`
- Goal w/o assist → `[{pid: scorer, key: 'g'}]`
- Callahan → `[{pid: scorer, key: 'g'}, {pid: scorer, key: 'c'}, {pid: thrower, key: 'ta'}]`

Used both for green-pulse on entering REVIEW_POINT and for red-pulse on undo.

#### Transitions

```
ACTIVE_POINT
  ├── G tap → GOAL_PROMPT → pick assister → commit → REVIEW_POINT
  │   └── GOAL_PROMPT → ⚡ Callahan → CALLAHAN_PROMPT → pick thrower → commit → REVIEW_POINT
  ├── A tap → ASSIST_PROMPT → pick scorer → commit → REVIEW_POINT
  ├── B tap → BLOCK_PROMPT → pick thrower → stamp B+TA → ACTIVE_POINT (unchanged)
  ├── TA tap → THROWAWAY_PROMPT → pick defender (or skip) → stamp → ACTIVE_POINT (unchanged)
  └── D/STL tap → stamp → ACTIVE_POINT (unchanged)

REVIEW_POINT
  ├── Hoàn tác (single paired undo) → DELETE outbox + restore ACTIVE_POINT from snapshot
  └── Tiếp tục → IDLE
```

Existing edit-mode commit (`editingPointNumber !== null`) bypasses REVIEW_POINT entirely — it still sets `IDLE` directly. Edits are deliberate; no inline review needed.

### 2. `commitPoint` flow changes

Current end-of-flow: `setPhase({ kind: 'IDLE' })`. New end-of-flow for non-edit commits:

1. Build `withCallahan` tallies (unchanged).
2. Capture `activePointSnapshot` from the `activePoint` argument (deep-cloned where needed; the captured object MUST hold pre-commit `tallies`, not the stamped ones).
3. Build `pairedStamps` array from `(scorer, assist, callahan, thrower-from-Callahan-flow)` via new `buildPairedStamps()` helper in `lib/tracker-stamps.ts`.
4. Push to `points`, update scores, write to IDB, enqueue `POST` (unchanged).
5. Set `recentBumps` entries for each entry in `pairedStamps` with `delta: +1`.
6. `setPhase({ kind: 'REVIEW_POINT', committedPointNumber, scorerTeam, activePointSnapshot, pairedStamps })`.

The Callahan flow stamps TA on the thrower **before** calling `commitPoint`. `pairedStamps` must include that TA entry too. Easiest fix: `CALLAHAN_PROMPT.pickThrower` passes the thrower id into `commitPoint` as an explicit fourth argument; `buildPairedStamps` includes it when `callahan === true`.

### 3. `REVIEW_POINT` render

Layout mirrors `ACTIVE_POINT` for spatial continuity:

- `ScoreHeader` (with updated scores reflecting the new goal)
- Header pill: `Điểm N · Vừa ghi` (instead of `Đang diễn`)
- Yellow summary banner — same style as `GOAL_PROMPT` — showing scorer name + team, and `Hỗ trợ: <assister>` if any (or `⚡ Callahan + TA: <thrower>` for Callahan)
- `PlayerRows` for both teams, **disabled** (stat buttons are non-interactive; `aria-disabled="true"`, cursor `default`). Stats display their post-commit counts. Cells in `pairedStamps` carry the green-pulse animation class on first render via `recentBumps`.
- Two action buttons:
  - `Hoàn tác` (variant `danger`): triggers paired undo (see section 4).
  - `Tiếp tục` (variant `primary`, full-width): `setPhase({ kind: 'IDLE' })`.

No history list, no sub picker, no stat-tap handlers in this phase.

### 4. Paired undo from REVIEW_POINT

`Hoàn tác` handler:

1. For each entry in `pairedStamps`, set `recentBumps[`${pid}:${key}`]` with `delta: -1, nonce: bumped`. Red pulses fire on the relevant cells (visible momentarily before the phase swap below).
2. Call existing `popLast(initial.matchId, setPoints, setGreenScore, setRedScore)` — DELETE-last outbox op, IDB update, score decrement.
3. `setPhase({ kind: 'ACTIVE_POINT', ...activePointSnapshot })`.

The snapshot's `tallies` is the pre-commit state, so reverting via snapshot restoration is exact — no need to inverse-apply individual stamps to compute the pre-commit tallies.

The red-pulse + phase swap race: the swap renders ACTIVE_POINT with snapshot tallies, so the cells where the goal/assist were stamped no longer hold those counts. The pulse runs on cells that no longer show the higher number — visually this reads as "the increment is being taken back." Acceptable.

`Tiếp tục` handler: `setPhase({ kind: 'IDLE' })`. No outbox op.

### 5. Pulse highlight system

New top-level state in `Tracker`:

```ts
const [recentBumps, setRecentBumps] = useState<Record<string, { delta: 1 | -1; nonce: number }>>({});
```

Key format: `${player_id}:${stat_key}`. `nonce` increments per re-bump on the same cell so React `key` changes and re-triggers the CSS animation when the same cell pulses twice in quick succession.

A single `useEffect` watches `recentBumps` keys and schedules cleanup: each entry self-removes 1.2s after it lands (slight margin over the 1s animation to avoid race with re-entry). Implementation: maintain a `Map<string, NodeJS.Timeout>` ref, clear+re-create timer per key on each set. Cleanup on unmount clears all pending timers.

`PlayerRows` stat-button cells read `recentBumps[`${pid}:${key}`]` and conditionally apply class `animate-pulse-green` or `animate-pulse-red` with `key={`${pid}:${key}:${nonce ?? 0}`}` so React remounts the node on every new bump, restarting the animation. The animation only affects `background-color`; border, text, and shadow remain stable to keep layout calm.

`app/globals.css` additions (under existing `@theme` block):

```css
@keyframes huc-pulse-green-fade {
  0% { background-color: var(--color-green-500); }
  100% { background-color: var(--color-white); }
}
@keyframes huc-pulse-red-fade {
  0% { background-color: var(--color-red-500); }
  100% { background-color: var(--color-white); }
}
.animate-pulse-green { animation: huc-pulse-green-fade 1s ease-out; }
.animate-pulse-red { animation: huc-pulse-red-fade 1s ease-out; }
```

Existing button base classes include `bg-white`; the keyframe's `100%` matches so the cell settles back to its normal background.

`recentBumps` is set from a single helper called by every stamp path:

```ts
function bumpRecent(pid: string, key: keyof Tally, delta: 1 | -1) {
  setRecentBumps(prev => {
    const k = `${pid}:${key}`;
    const prevNonce = prev[k]?.nonce ?? 0;
    return { ...prev, [k]: { delta, nonce: prevNonce + 1 } };
  });
}
```

Call sites:

- ACTIVE_POINT direct stamps (`D`, `STL`): `bumpRecent(pid, key, +1)` after `applyTap`.
- BLOCK_PROMPT resolve: `bumpRecent(defender, 'b', +1)` + `bumpRecent(thrower, 'ta', +1)`.
- THROWAWAY_PROMPT resolve (with defender): `bumpRecent(thrower, 'ta', +1)` + `bumpRecent(defender, 'b', +1)`.
- THROWAWAY_PROMPT skip: `bumpRecent(thrower, 'ta', +1)`.
- `commitPoint` (after applying stamps, before `setPhase(REVIEW_POINT)`): one `bumpRecent` per entry in `pairedStamps`, `delta: +1`.
- ACTIVE_POINT `undoTap`: `bumpRecent(lastEvent.pid, lastEvent.key, -1)` + paired entry if `lastEvent.pair`.
- REVIEW_POINT `Hoàn tác`: one `bumpRecent` per entry in `pairedStamps`, `delta: -1`.

`popLast` (from IDLE history's `Làm lại điểm cuối`) does NOT trigger pulse — that surface is a non-row history list, no cell to pulse on.

### 6. Cooldown lock

New top-level state in `Tracker`:

```ts
const cooldowns = useRef<Map<string, number>>(new Map());
```

Key format: `${player_id}:${stat_key}`. Value: expiry timestamp (ms since epoch). Use a `Ref` rather than `useState` — read on tap, no render needed when entries expire. Stale entries get overwritten/cleared lazily; no timer-driven cleanup.

#### Lock-set call sites (same as `bumpRecent` for `+1` paths)

After each successful stamp in ACTIVE_POINT (including via prompt resolution paths), set:

```ts
cooldowns.current.set(`${pid}:${key}`, Date.now() + 5000);
```

#### Lock-check call site

In `PlayerRows.onTap` handler (which lives inside ACTIVE_POINT branch of `Tracker`):

```ts
const tap = (pid: string, key: keyof Tally) => {
  const expiry = cooldowns.current.get(`${pid}:${key}`);
  if (expiry && expiry > Date.now()) return; // silent ignore
  // ... existing logic
};
```

#### Lock-clear paths

- ACTIVE_POINT `undoTap`: delete `cooldowns.current` entry for `lastEvent.pid:lastEvent.key` (and the paired entry if any). User explicitly retried — let them re-tap.
- REVIEW_POINT `Hoàn tác`: delete `cooldowns.current` entries for every `(pid, key)` in `pairedStamps`. Same rationale.
- `takeField()` (entering new ACTIVE_POINT): `cooldowns.current.clear()`. New point, clean slate.
- `popLast` from IDLE: clear cooldowns. Defensive — covers the case where the user undid a point and immediately starts a new one with the same line.

#### Out-of-scope surfaces (no lock)

LINE_SELECT toggles, sub picker, prompt-resolution tiles (GOAL/ASSIST/BLOCK/THROWAWAY/CALLAHAN), history controls, and REVIEW_POINT buttons. Lock applies only to `PlayerRows.onTap` invoked from ACTIVE_POINT.

### 7. Helper extraction: `lib/tracker-stamps.ts`

Extract two pure functions for testability:

```ts
export type StampEvent = { pid: string; key: 'g' | 'a' | 'b' | 'ta' | 'd' | 'stl' | 'c' };

export function buildPairedStamps(args: {
  scorer: string;
  assist: string | null;
  callahan: boolean;
  callahanThrower: string | null;  // required when callahan === true
}): StampEvent[];

export function applyStamps(
  tallies: Record<string, Tally>,
  events: StampEvent[],
  delta: 1 | -1,
): Record<string, Tally>;
```

`applyStamps` is a thin wrapper around the existing `applyTap` in `Tracker.tsx`. Both are exported so `Tracker.tsx` can keep using `applyTap` internally or migrate. `applyTap` itself moves into `lib/tracker-stamps.ts` so the test suite covers it.

### 8. Vietnamese copy

- REVIEW_POINT header pill: `Điểm N · Vừa ghi`
- REVIEW_POINT undo button: `Hoàn tác`
- REVIEW_POINT continue button: `Tiếp tục`
- REVIEW_POINT summary banner labels: `GOAL` / `CALLAHAN` (existing) + body `<scorer> (TURTLE/DRAGON)` + `Hỗ trợ: <assister>` or `TA: <thrower>` line.

## Testing

### Unit tests (`lib/__tests__/tracker-stamps.test.ts`)

- `applyStamps` +1 single event increments tally for `(pid, key)`.
- `applyStamps` -1 single event decrements; reaches 0 → entry removed (matches existing `applyTap` zero-cleanup behavior).
- `applyStamps` paired events stamp both atomically.
- `buildPairedStamps` for assist flow: returns `[g(scorer), a(assister)]`.
- `buildPairedStamps` for no-assist flow: returns `[g(scorer)]`.
- `buildPairedStamps` for Callahan flow: returns `[g(scorer), c(scorer), ta(thrower)]` and throws if `callahanThrower === null` while `callahan === true`.

### Component tests (`app/admin/tran-dau/[matchId]/track/__tests__/Tracker.test.tsx`)

Use Vitest + React Testing Library. Mock IDB via fake-indexeddb (add to `vitest.setup.ts` if not already present). Roster: 5 green + 5 red fixed.

- **Review phase renders after assist commit:** start a point, tap a green player's G, pick an assister, assert `Điểm 1 · Vừa ghi` banner + two buttons + disabled PlayerRows.
- **Review undo restores ACTIVE_POINT:** from review, tap `Hoàn tác`, assert `Đang diễn` pill returns, line preserved, score decremented, outbox has POST + DELETE.
- **Review continue → IDLE:** tap `Tiếp tục`, assert IDLE state with score reflecting the goal and history entry present.
- **Cooldown blocks second G tap:** rapid two-tap on same player's G in ACTIVE_POINT, assert only one GOAL_PROMPT was entered (single `setPhase` to GOAL_PROMPT).
- **Cooldown clears on undo:** stamp D on a player, undo via `Làm lại lần cuối`, tap D again immediately, assert second tap succeeds (tally increments).
- **Cooldown clears on new point:** stamp G via full commit, take new line, tap same player's G immediately, assert prompt opens (no lock from prior point).
- **Pulse class applied on stamp:** stamp D, assert the D cell on that player carries `animate-pulse-green` class.
- **Pulse class applied red on undo:** stamp D then undo, assert `animate-pulse-red` class on the same cell.

### Manual smoke

- Live tracker on phone in field conditions: goal flow visible, undo from review works, no visible artifacts during pulse, cooldown does not block legitimate paired play (catch a block, opposing thrower's TA stamps).
- Offline path: turn airplane mode on, run goal → review → Tiếp tục → another goal → undo. Re-enable network; outbox drains cleanly; server state matches.

## Follow-ups landed after initial implementation

These changes were driven by field-smoke feedback on 2026-05-22 after the original plan executed. Each is a behavioral revision of the system described above.

### 1. `lastEvent` → `eventStack: TallyEvent[]` (multi-step undo)

`ActivePoint.lastEvent: TallyEvent | null` is replaced with `eventStack: TallyEvent[]`. Each stamp/sub pushes one entry. `undoTap` pops the top entry and reverses it. Multiple Undo taps peel back through the point's history to its start. Button disables when stack is empty.

The pre-commit snapshot captured into `REVIEW_POINT` naturally carries the full stack — undo from REVIEW restores ACTIVE_POINT with all pre-goal events still undoable.

### 2. `TallyEvent` as discriminated union

```ts
type TallyEvent =
  | { type: 'stamp'; stamps: StampEvent[] }
  | { type: 'sub'; team: 'green' | 'red'; prevLine: string[]; prevParticipants: string[] };
```

The `stamps` variant covers all stat-stamp paths (direct d/stl, BLOCK pair, THROWAWAY pair, THROWAWAY skip, and the goal-commit paired stamps). The `sub` variant captures pre-sub line + participants so undoing a substitution restores the line.

### 3. Substitution as an undoable event

The `swap` handler in the sub picker now pushes a `sub`-typed event before mutating `lineGreen`/`lineRed`/`participants`. `undoTap`'s sub branch restores from the captured snapshots. Sub picker remains out of cooldown scope (still no rate-limit on the sub button or sub-pick tiles). Cooldowns on the subbed-out player persist across sub-in/sub-undo.

### 4. Name pulse on substitution

`bumpRecent`'s key parameter widens from `keyof Tally` to `keyof Tally | 'name'`. The sub `swap` fires `bumpRecent(newPid, 'name', +1)`. The sub-undo path computes the subbed-in pid from `currentLine.find(pid => !prevLine.includes(pid))` and fires `bumpRecent(subbedInPid, 'name', -1)` before line rollback.

`PlayerRows` reads `recentBumps[`${pid}:name`]` and applies `huc-pulse-green` / `huc-pulse-red` to the name `<span>`. The span's `key` includes the nonce so the CSS animation restarts on re-bump. The row container key stays as `pid` to avoid tearing down the entire row (and its in-flight stat-cell animations) on every name bump.

### 5. REVIEW_POINT displays post-commit tallies

Section 3 specified post-commit numeric display, but the initial implementation passed `rp.activePointSnapshot.tallies` (pre-commit). The fix derives `displayTallies = applyStamps(rp.activePointSnapshot.tallies, rp.pairedStamps, +1)` and passes that to `PlayerRows`. Pulse classes still fire (driven by `recentBumps`, not by cell numbers).

### 6. Vietnamese copy and iconography

| Surface | Old | New |
|---|---|---|
| REVIEW_POINT undo button | `Hoàn tác` | `↶ Undo` |
| ACTIVE_POINT undo button | `Làm lại lần cuối` | `↶ Undo thao tác cuối` |
| IDLE history undo button | `Làm lại điểm cuối` | `↶ Undo điểm cuối` |

The `↶` glyph prefixes all three undo buttons for visual consistency. Continue button (`Tiếp tục`) and other Vietnamese strings unchanged.

## Open questions

None — all design decisions resolved in brainstorming session 2026-05-22 plus follow-up iterations.
