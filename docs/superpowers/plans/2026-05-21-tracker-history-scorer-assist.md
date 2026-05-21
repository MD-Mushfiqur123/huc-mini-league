# Tracker History Scorer/Assist + Callahan TA Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add scorer/assist (and callahan thrower) display lines to every row of the live tracker's point history, and add a new prompt step so that committing a Callahan also records one TA against the picked opposing thrower.

**Architecture:** All UI changes confined to `app/admin/tran-dau/[matchId]/track/Tracker.tsx`. Add a new `CALLAHAN_PROMPT` phase to the existing phase state machine and rewire the existing `⚡ Callahan` button so it transitions to that prompt instead of committing immediately. Extract a small pure helper into `lib/tracker-summary.ts` that derives `{ scorerPid, assisterPid, callahanThrowerPid }` from a `CachedPoint`. The `History` component calls this helper plus a roster name-lookup to render a second line per row.

**Tech Stack:** Next.js 16 client component, React 19, Vitest for the helper unit tests, Tailwind v4 classes for styling. No database, schema, or API changes.

**Reference:** `docs/superpowers/specs/2026-05-21-tracker-history-scorer-assist-design.md`

---

## File map

- **Create:** `lib/tracker-summary.ts` — pure `derivePointSummary(point)` helper. No imports from Dexie or `@/lib/db` (which loads better-sqlite3 and breaks Vitest in jsdom mode unless carefully isolated). Re-declares the minimal `CachedPoint`-compatible shape inline to stay pure.
- **Create:** `lib/__tests__/tracker-summary.test.ts` — vitest cases for normal goal, callahan w/ thrower, callahan w/o thrower (legacy), missing scorer.
- **Modify:** `app/admin/tran-dau/[matchId]/track/Tracker.tsx`
  - Phase union (~line 38–45): add `CALLAHAN_PROMPT` variant.
  - `commitPoint` callers: unchanged signature; only the `GOAL_PROMPT` `⚡` button is rewired.
  - `GOAL_PROMPT` render branch (~line 409–446): change `commit(null, true)` button onClick to `setPhase({ kind: 'CALLAHAN_PROMPT', ... })`.
  - Add a new render branch after `GOAL_PROMPT` for `CALLAHAN_PROMPT`.
  - `History` component (~line 716–737): add `roster` prop, call `derivePointSummary`, render a second line.
  - `Tracker` render of `<History ... />` (~line 262): pass `roster={initial.roster}`.

---

## Task 1: Create the pure summary helper + tests

**Files:**
- Create: `lib/tracker-summary.ts`
- Create: `lib/__tests__/tracker-summary.test.ts`

- [ ] **Step 1: Write the failing test file**

```ts
// lib/__tests__/tracker-summary.test.ts
import { describe, it, expect } from 'vitest';
import { derivePointSummary } from '@/lib/tracker-summary';

const tally = (over: Partial<{ g: number; a: number; b: number; ta: number; d: number; stl: number; c: number }> = {}) => ({
  g: 0, a: 0, b: 0, ta: 0, d: 0, stl: 0, c: 0, ...over,
});

describe('derivePointSummary', () => {
  it('returns scorer + assister for a normal goal', () => {
    const summary = derivePointSummary({
      scoring_team: 'green',
      is_callahan: 0,
      participants_green: ['p1', 'p2', 'p3', 'p4', 'p5'],
      participants_red:   ['p6', 'p7', 'p8', 'p9', 'p10'],
      tallies: {
        p1: tally({ g: 1 }),
        p2: tally({ a: 1 }),
      },
    });
    expect(summary).toEqual({
      scorerPid: 'p1',
      assisterPid: 'p2',
      callahanThrowerPid: null,
    });
  });

  it('returns scorer + thrower for a callahan with recorded TA', () => {
    const summary = derivePointSummary({
      scoring_team: 'green',
      is_callahan: 1,
      participants_green: ['p1', 'p2', 'p3', 'p4', 'p5'],
      participants_red:   ['p6', 'p7', 'p8', 'p9', 'p10'],
      tallies: {
        p1: tally({ g: 1, c: 1 }),
        p7: tally({ ta: 1 }),
      },
    });
    expect(summary).toEqual({
      scorerPid: 'p1',
      assisterPid: null,
      callahanThrowerPid: 'p7',
    });
  });

  it('returns null thrower for a legacy callahan with no opponent TA', () => {
    const summary = derivePointSummary({
      scoring_team: 'red',
      is_callahan: 1,
      participants_green: ['p1', 'p2', 'p3', 'p4', 'p5'],
      participants_red:   ['p6', 'p7', 'p8', 'p9', 'p10'],
      tallies: {
        p6: tally({ g: 1, c: 1 }),
      },
    });
    expect(summary).toEqual({
      scorerPid: 'p6',
      assisterPid: null,
      callahanThrowerPid: null,
    });
  });

  it('ignores TA recorded on a teammate for callahan thrower derivation', () => {
    const summary = derivePointSummary({
      scoring_team: 'green',
      is_callahan: 1,
      participants_green: ['p1', 'p2', 'p3', 'p4', 'p5'],
      participants_red:   ['p6', 'p7', 'p8', 'p9', 'p10'],
      tallies: {
        p1: tally({ g: 1, c: 1 }),
        p2: tally({ ta: 1 }),
        p7: tally({ ta: 1 }),
      },
    });
    expect(summary.callahanThrowerPid).toBe('p7');
  });

  it('returns null scorer when tallies are empty (defensive)', () => {
    const summary = derivePointSummary({
      scoring_team: 'green',
      is_callahan: 0,
      participants_green: ['p1', 'p2', 'p3', 'p4', 'p5'],
      participants_red:   ['p6', 'p7', 'p8', 'p9', 'p10'],
      tallies: {},
    });
    expect(summary.scorerPid).toBeNull();
    expect(summary.assisterPid).toBeNull();
    expect(summary.callahanThrowerPid).toBeNull();
  });
});
```

- [ ] **Step 2: Run the test and confirm it fails on module-missing**

Run:
```bash
npm test -- lib/__tests__/tracker-summary.test.ts
```
Expected: FAIL — module `@/lib/tracker-summary` not found.

- [ ] **Step 3: Implement the helper**

Create `lib/tracker-summary.ts`:

```ts
type Tally = { g: number; a: number; b: number; ta: number; d: number; stl: number; c: number };

export type PointSummaryInput = {
  scoring_team: 'green' | 'red';
  is_callahan: 0 | 1;
  participants_green: string[];
  participants_red: string[];
  tallies: Record<string, Tally>;
};

export type PointSummary = {
  scorerPid: string | null;
  assisterPid: string | null;
  callahanThrowerPid: string | null;
};

export function derivePointSummary(point: PointSummaryInput): PointSummary {
  let scorerPid: string | null = null;
  let assisterPid: string | null = null;
  for (const [pid, t] of Object.entries(point.tallies)) {
    if (t.g === 1) scorerPid = pid;
    if (t.a === 1) assisterPid = pid;
  }

  let callahanThrowerPid: string | null = null;
  if (point.is_callahan === 1) {
    const opposingParticipants =
      point.scoring_team === 'green' ? point.participants_red : point.participants_green;
    for (const [pid, t] of Object.entries(point.tallies)) {
      if (t.ta > 0 && opposingParticipants.includes(pid)) {
        callahanThrowerPid = pid;
        break;
      }
    }
  }

  return { scorerPid, assisterPid, callahanThrowerPid };
}
```

- [ ] **Step 4: Run the tests and confirm they pass**

Run:
```bash
npm test -- lib/__tests__/tracker-summary.test.ts
```
Expected: PASS (5/5).

- [ ] **Step 5: Commit**

```bash
git add lib/tracker-summary.ts lib/__tests__/tracker-summary.test.ts
git -c commit.gpgsign=false commit -m "feat(tracker): add derivePointSummary helper"
```

---

## Task 2: Add CALLAHAN_PROMPT phase to Tracker state machine

**Files:**
- Modify: `app/admin/tran-dau/[matchId]/track/Tracker.tsx`

Goal: introduce the new phase variant + render branch, and rewire the existing `⚡ Callahan` button. After this task the Callahan flow goes Goal → Callahan-prompt → opponent pick → commit, with the picked opponent's `ta` incremented before commit.

- [ ] **Step 1: Extend the Phase union**

Locate the `Phase` type definition (around line 38–45 of `Tracker.tsx`). It currently reads:

```ts
type Phase =
  | { kind: 'IDLE' }
  | { kind: 'LINE_SELECT'; green: string[]; red: string[] }
  | ActivePoint
  | { kind: 'GOAL_PROMPT'; scorer: string; activePoint: ActivePoint }
  | { kind: 'ASSIST_PROMPT'; assister: string; activePoint: ActivePoint }
  | { kind: 'BLOCK_PROMPT'; defender: string; activePoint: ActivePoint }
  | { kind: 'THROWAWAY_PROMPT'; thrower: string; activePoint: ActivePoint };
```

Replace it with:

```ts
type Phase =
  | { kind: 'IDLE' }
  | { kind: 'LINE_SELECT'; green: string[]; red: string[] }
  | ActivePoint
  | { kind: 'GOAL_PROMPT'; scorer: string; activePoint: ActivePoint }
  | { kind: 'CALLAHAN_PROMPT'; scorer: string; scorerTeam: 'green' | 'red'; activePoint: ActivePoint }
  | { kind: 'ASSIST_PROMPT'; assister: string; activePoint: ActivePoint }
  | { kind: 'BLOCK_PROMPT'; defender: string; activePoint: ActivePoint }
  | { kind: 'THROWAWAY_PROMPT'; thrower: string; activePoint: ActivePoint };
```

- [ ] **Step 2: Rewire the ⚡ Callahan button in GOAL_PROMPT**

In the `GOAL_PROMPT` render branch find the line:

```tsx
<AdminButton fullWidth variant="danger" onClick={() => commit(null, true)}>⚡ Callahan</AdminButton>
```

Replace its `onClick` so it transitions to `CALLAHAN_PROMPT` instead of committing. The new line reads:

```tsx
<AdminButton
  fullWidth
  variant="danger"
  onClick={() => setPhase({ kind: 'CALLAHAN_PROMPT', scorer: gp.scorer, scorerTeam, activePoint: gp.activePoint })}
>
  ⚡ Callahan
</AdminButton>
```

(The `scorerTeam` const is already defined earlier in the `GOAL_PROMPT` branch — no new computation needed.)

- [ ] **Step 3: Add the CALLAHAN_PROMPT render branch**

Immediately after the `GOAL_PROMPT` render branch (i.e. after its closing `}` on the line containing `if (phase.kind === 'GOAL_PROMPT') { ... }`), add the new branch:

```tsx
if (phase.kind === 'CALLAHAN_PROMPT') {
  const cp = phase;
  const opposingLine = cp.scorerTeam === 'green' ? cp.activePoint.lineRed : cp.activePoint.lineGreen;
  const scorerName = initial.roster.find(r => r.player_id === cp.scorer)?.name ?? cp.scorer;

  const pickThrower = (thrower: string) => {
    const withTA = applyTap(cp.activePoint.tallies, thrower, 'ta', +1);
    const apWithTA: ActivePoint = { ...cp.activePoint, tallies: withTA };
    commitPoint(apWithTA, cp.scorer, cp.scorerTeam, null, true);
  };

  return (
    <div className="flex flex-col gap-3 px-4 py-5">
      <ScoreHeader green={greenScore} red={redScore} />
      <div className="rounded-xl border-2 border-ink-900 bg-yellow-500 px-4 py-3 shadow-[0_2px_0_var(--color-ink-900)]">
        <span className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-900">CALLAHAN</span>
        <div className="font-display text-xl font-black italic">{scorerName} ({cp.scorerTeam === 'green' ? 'TURTLE' : 'DRAGON'})</div>
      </div>
      <h3 className="font-sans text-[11px] font-extrabold uppercase tracking-wider text-ink-500">Ai mất đĩa?</h3>
      <div className="grid grid-cols-2 gap-2">
        {opposingLine.map(pid => {
          const name = initial.roster.find(r => r.player_id === pid)?.name ?? pid;
          return (
            <button
              key={pid}
              type="button"
              onClick={() => pickThrower(pid)}
              className="rounded-xl border-2 border-ink-900 bg-white px-3 py-2.5 font-sans text-[13px] font-bold text-ink-900 shadow-[0_2px_0_var(--color-ink-900)]"
            >
              {name}
            </button>
          );
        })}
      </div>
      <AdminButton variant="ghost" onClick={() => setPhase(cp.activePoint)}>Quay lại điểm</AdminButton>
    </div>
  );
}
```

- [ ] **Step 4: Type-check the file**

Run:
```bash
npx tsc --noEmit
```
Expected: no errors. (The `Phase` union exhaustiveness is implicit — adding the new variant is non-breaking because every `phase.kind === ...` branch is an `if` chain.)

- [ ] **Step 5: Manual smoke — Callahan flow**

Run dev server in one terminal:
```bash
npm run seed:e2e && npm run dev
```

In a browser:
1. Log in to `/admin/login` with the configured `ADMIN_PASSWORD`.
2. Navigate to a tracker URL for an upcoming match, e.g. `/admin/tran-dau/<matchId>/track`.
3. Start a point, pick 5 + 5, take the field.
4. Tap `G` on a player → `GOAL_PROMPT` appears.
5. Tap `⚡ Callahan` → `CALLAHAN_PROMPT` appears with the **opposing** 5-player line.
6. Tap any opposing player → the point commits. Score increments for the scorer's team.
7. In the per-player stats on the tracker (or via the match detail page after refresh), the picked opponent's `TA` count = 1.
8. Tap `Quay lại điểm` from `CALLAHAN_PROMPT` to confirm the back-out path returns to `ACTIVE_POINT` with prior tallies preserved.

- [ ] **Step 6: Commit**

```bash
git add app/admin/tran-dau/'[matchId]'/track/Tracker.tsx
git -c commit.gpgsign=false commit -m "feat(tracker): prompt for thrower TA on callahan goals"
```

---

## Task 3: Show scorer/assist (and callahan thrower) in history rows

**Files:**
- Modify: `app/admin/tran-dau/[matchId]/track/Tracker.tsx`

- [ ] **Step 1: Add roster prop to History + pass it from Tracker**

Locate the call site (around line 262):

```tsx
<History points={points} onPopLast={() => { void popLast(initial.matchId, setPoints, setGreenScore, setRedScore); }} onEdit={openEdit} />
```

Change to:

```tsx
<History points={points} roster={initial.roster} onPopLast={() => { void popLast(initial.matchId, setPoints, setGreenScore, setRedScore); }} onEdit={openEdit} />
```

Then update the `History` function signature (around line 716):

```tsx
function History({ points, roster, onPopLast, onEdit }: { points: CachedPoint[]; roster: RosterEntry[]; onPopLast: () => void; onEdit: (n: number) => void }) {
```

- [ ] **Step 2: Import the helper at the top of Tracker.tsx**

Add to the imports near the top of `Tracker.tsx`:

```ts
import { derivePointSummary } from '@/lib/tracker-summary';
```

(Place it next to the other `@/lib/...` imports.)

- [ ] **Step 3: Render scorer/assist/thrower line inside History rows**

Replace the body of the History component's `.map(...)` (the existing `<button>` block) with one that adds line 2 underneath:

```tsx
{points.slice().reverse().map(p => {
  const summary = derivePointSummary(p);
  const nameOf = (pid: string | null) => pid ? (roster.find(r => r.player_id === pid)?.name ?? pid) : null;
  const scorerName  = nameOf(summary.scorerPid);
  const assistName  = nameOf(summary.assisterPid);
  const throwerName = nameOf(summary.callahanThrowerPid);

  return (
    <button
      key={p.point_number}
      type="button"
      onClick={() => onEdit(p.point_number)}
      className="flex flex-col gap-1 rounded-lg border border-ink-200 bg-white px-3 py-2 text-left"
    >
      <div className="flex items-center justify-between">
        <span className="font-sans text-[12px] font-bold text-ink-900">Điểm {p.point_number}</span>
        <AdminChip variant={p.scoring_team === 'green' ? 'green' : 'red'}>
          {p.is_callahan ? 'CAL' : 'GOAL'} {p.scoring_team === 'green' ? 'TURTLE' : 'DRAGON'}
        </AdminChip>
      </div>
      {scorerName && (
        <div className="font-sans text-[11px] font-medium text-ink-500">
          {p.is_callahan ? <span className="mr-0.5">⚡</span> : null}
          <span className="font-extrabold text-ink-900">G</span> {scorerName}
          {assistName && (
            <>
              <span className="mx-1">·</span>
              <span className="font-extrabold text-ink-900">A</span> {assistName}
            </>
          )}
          {p.is_callahan === 1 && throwerName && (
            <>
              <span className="mx-1">·</span>
              <span className="font-extrabold text-ink-900">TA</span> {throwerName}
            </>
          )}
        </div>
      )}
    </button>
  );
})}
```

Note: the wrapper button changed from `flex items-center justify-between` to `flex flex-col gap-1 ... text-left` so the two lines stack. The original right-justified chip layout is preserved by an inner `<div className="flex items-center justify-between">`.

- [ ] **Step 4: Type-check**

Run:
```bash
npx tsc --noEmit
```
Expected: no errors.

- [ ] **Step 5: Manual smoke — history rendering**

With `npm run dev` running:

1. Open a tracker URL with at least 2 committed points: one normal goal w/ assist, one callahan.
2. Confirm the history list shows two rows.
3. Normal-goal row: line 1 has `Điểm N` + green/red chip; line 2 shows `G <name> · A <name>`.
4. Callahan row: line 1 shows `CAL <team>` chip; line 2 shows `⚡ G <name> · TA <name>` (the opponent picked in Task 2).
5. Tap a row → it still opens the edit phase (`openEdit`) — preserve existing behavior.
6. If you have a pre-feature callahan point sitting in the DB with no TA, verify its row falls back to `⚡ G <name>` (no TA segment).

- [ ] **Step 6: Run the full test suite to confirm no regressions**

Run:
```bash
npm test
```
Expected: all suites pass.

- [ ] **Step 7: Commit**

```bash
git add app/admin/tran-dau/'[matchId]'/track/Tracker.tsx
git -c commit.gpgsign=false commit -m "feat(tracker): show scorer/assist/thrower on history rows"
```

---

## Done criteria

- `npm test` is green.
- `npx tsc --noEmit` is clean.
- Live tracker history shows a second line per row matching the spec (G/A for goals; ⚡ G/TA for callahans).
- New point committed as a callahan goes through `CALLAHAN_PROMPT` and writes a TA against the picked opponent that survives a server flush + page reload.
