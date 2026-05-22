# Tracker UX: Review Phase, Pulse Highlights, Cooldown Lock — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a post-commit review phase to the live tracker (so a mistaken goal can be undone), pulse stat-button cells on tally changes (green +1 / red −1), and a 5s per-(player, key) cooldown that silently suppresses rapid accidental re-taps.

**Architecture:** Three layered changes to `app/admin/tran-dau/[matchId]/track/Tracker.tsx`. Pure tally logic moves to a new `lib/tracker-stamps.ts` for unit-testing. Two CSS keyframes are added to `app/globals.css`. A new `REVIEW_POINT` variant joins the `Phase` discriminated union; existing outbox schema is unchanged (POST on commit, DELETE on undo). A separate testing-infra phase adds jsdom + React Testing Library + fake-indexeddb for component smoke tests.

**Tech Stack:** Next.js 16, React 19, TypeScript, Tailwind CSS v4, Vitest, Dexie (IndexedDB), better-sqlite3.

**Spec:** `docs/superpowers/specs/2026-05-22-tracker-review-pulse-cooldown-design.md`

---

## Phase A — Helper extraction (pure functions, TDD)

The existing `applyTap` lives inline in `Tracker.tsx:607`. Move it into a new module alongside two new helpers (`applyStamps`, `buildPairedStamps`) so the tally arithmetic can be unit-tested in isolation. Component code keeps importing from one place.

### Task 1: Create `lib/tracker-stamps.ts` with types + failing tests

**Files:**
- Create: `lib/tracker-stamps.ts`
- Test: `lib/__tests__/tracker-stamps.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `lib/__tests__/tracker-stamps.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import {
  applyTap,
  applyStamps,
  buildPairedStamps,
  type Tally,
  type StampEvent,
} from '@/lib/tracker-stamps';

const emptyTallies = (): Record<string, Tally> => ({});

describe('applyTap', () => {
  it('increments a stat for a player', () => {
    const next = applyTap(emptyTallies(), 'p1', 'g', +1);
    expect(next.p1).toEqual({ g: 1, a: 0, b: 0, ta: 0, d: 0, stl: 0, c: 0 });
  });

  it('decrements and floors at zero', () => {
    const start = applyTap(emptyTallies(), 'p1', 'g', +1);
    const next = applyTap(start, 'p1', 'g', -1);
    expect(next.p1).toBeUndefined();
  });

  it('does not floor unrelated stats when one stat zeros out', () => {
    const start = { p1: { g: 1, a: 1, b: 0, ta: 0, d: 0, stl: 0, c: 0 } };
    const next = applyTap(start, 'p1', 'g', -1);
    expect(next.p1).toEqual({ g: 0, a: 1, b: 0, ta: 0, d: 0, stl: 0, c: 0 });
  });
});

describe('applyStamps', () => {
  it('applies multiple +1 stamps atomically', () => {
    const events: StampEvent[] = [
      { pid: 'p1', key: 'g' },
      { pid: 'p2', key: 'a' },
    ];
    const next = applyStamps(emptyTallies(), events, +1);
    expect(next.p1.g).toBe(1);
    expect(next.p2.a).toBe(1);
  });

  it('applies multiple -1 stamps atomically', () => {
    const start = applyStamps(emptyTallies(), [
      { pid: 'p1', key: 'g' },
      { pid: 'p2', key: 'a' },
    ], +1);
    const next = applyStamps(start, [
      { pid: 'p1', key: 'g' },
      { pid: 'p2', key: 'a' },
    ], -1);
    expect(next).toEqual({});
  });
});

describe('buildPairedStamps', () => {
  it('returns [G] for a no-assist goal', () => {
    const stamps = buildPairedStamps({
      scorer: 'p1', assist: null, callahan: false, callahanThrower: null,
    });
    expect(stamps).toEqual([{ pid: 'p1', key: 'g' }]);
  });

  it('returns [G, A] for an assisted goal', () => {
    const stamps = buildPairedStamps({
      scorer: 'p1', assist: 'p2', callahan: false, callahanThrower: null,
    });
    expect(stamps).toEqual([
      { pid: 'p1', key: 'g' },
      { pid: 'p2', key: 'a' },
    ]);
  });

  it('returns [G, C, TA] for a Callahan', () => {
    const stamps = buildPairedStamps({
      scorer: 'p1', assist: null, callahan: true, callahanThrower: 'p3',
    });
    expect(stamps).toEqual([
      { pid: 'p1', key: 'g' },
      { pid: 'p1', key: 'c' },
      { pid: 'p3', key: 'ta' },
    ]);
  });

  it('throws if callahan=true and thrower=null', () => {
    expect(() => buildPairedStamps({
      scorer: 'p1', assist: null, callahan: true, callahanThrower: null,
    })).toThrow();
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- lib/__tests__/tracker-stamps.test.ts`
Expected: FAIL with `Cannot find module '@/lib/tracker-stamps'`.

- [ ] **Step 3: Implement `lib/tracker-stamps.ts`**

```ts
export type Tally = {
  g: number;
  a: number;
  b: number;
  ta: number;
  d: number;
  stl: number;
  c: number;
};

export type StatKey = keyof Tally;

export type StampEvent = { pid: string; key: StatKey };

export const emptyTally = (): Tally => ({
  g: 0, a: 0, b: 0, ta: 0, d: 0, stl: 0, c: 0,
});

export function applyTap(
  tallies: Record<string, Tally>,
  pid: string,
  key: StatKey,
  delta: number,
): Record<string, Tally> {
  const cur = tallies[pid] ?? emptyTally();
  const nextValue = (cur[key] ?? 0) + delta;
  if (nextValue <= 0 && Object.values({ ...cur, [key]: 0 }).every(v => v === 0)) {
    const rest = { ...tallies };
    delete rest[pid];
    return rest;
  }
  return { ...tallies, [pid]: { ...cur, [key]: Math.max(0, nextValue) } };
}

export function applyStamps(
  tallies: Record<string, Tally>,
  events: StampEvent[],
  delta: 1 | -1,
): Record<string, Tally> {
  return events.reduce((acc, e) => applyTap(acc, e.pid, e.key, delta), tallies);
}

export function buildPairedStamps(args: {
  scorer: string;
  assist: string | null;
  callahan: boolean;
  callahanThrower: string | null;
}): StampEvent[] {
  if (args.callahan && !args.callahanThrower) {
    throw new Error('buildPairedStamps: callahan=true requires callahanThrower');
  }
  const stamps: StampEvent[] = [{ pid: args.scorer, key: 'g' }];
  if (args.assist) stamps.push({ pid: args.assist, key: 'a' });
  if (args.callahan) {
    stamps.push({ pid: args.scorer, key: 'c' });
    stamps.push({ pid: args.callahanThrower!, key: 'ta' });
  }
  return stamps;
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- lib/__tests__/tracker-stamps.test.ts`
Expected: PASS — all 7 tests green.

- [ ] **Step 5: Type-check the module in isolation**

Run: `npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 6: Commit**

```bash
git add lib/tracker-stamps.ts lib/__tests__/tracker-stamps.test.ts
git -c commit.gpgsign=false commit -m "feat(tracker): extract pure tally helpers to tracker-stamps"
```

### Task 2: Migrate `Tracker.tsx` to use `tracker-stamps`

**Files:**
- Modify: `app/admin/tran-dau/[matchId]/track/Tracker.tsx`

- [ ] **Step 1: Replace local `applyTap` + `emptyTally` with imports**

In `Tracker.tsx`:

Remove the local definitions at lines ~25 and ~607:

```ts
// REMOVE:
const emptyTally = (): Tally => ({ g: 0, a: 0, b: 0, ta: 0, d: 0, stl: 0, c: 0 });

// REMOVE:
function applyTap(tallies, pid, key, delta) { /* ... */ }
```

Remove the local `type Tally` (line ~23):

```ts
// REMOVE:
type Tally = { g: number; a: number; b: number; ta: number; d: number; stl: number; c: number };
```

Update the import section at the top:

```ts
import { trackerDb, newClientUuid, type CachedPoint, type OutboxRow } from '@/lib/idb/db';
import { enqueue, flushOutbox, retryFailed } from '@/lib/idb/outbox';
import { AdminButton, AdminChip } from '@/components/admin/AdminShell';
import { derivePointSummary } from '@/lib/tracker-summary';
import { applyTap, emptyTally, type Tally } from '@/lib/tracker-stamps';
```

- [ ] **Step 2: Type-check**

Run: `npx tsc --noEmit`
Expected: no errors. (If `keyof Tally` references survive, they are now satisfied by the imported type.)

- [ ] **Step 3: Run the full test suite**

Run: `npm test`
Expected: all previously passing tests still pass.

- [ ] **Step 4: Commit**

```bash
git add app/admin/tran-dau/[matchId]/track/Tracker.tsx
git -c commit.gpgsign=false commit -m "refactor(tracker): import applyTap from tracker-stamps"
```

---

## Phase B — CSS keyframes

### Task 3: Add pulse animations to `app/globals.css`

**Files:**
- Modify: `app/globals.css`

- [ ] **Step 1: Append keyframes + utility classes after the `@theme` block**

Add the following block at the bottom of `app/globals.css`:

```css
@keyframes huc-pulse-green-fade {
  0%   { background-color: var(--color-green-500); }
  100% { background-color: var(--color-white, #ffffff); }
}

@keyframes huc-pulse-red-fade {
  0%   { background-color: var(--color-red-500); }
  100% { background-color: var(--color-white, #ffffff); }
}

.huc-pulse-green { animation: huc-pulse-green-fade 1s ease-out; }
.huc-pulse-red   { animation: huc-pulse-red-fade   1s ease-out; }
```

(Class names use the `huc-` prefix to avoid colliding with any future Tailwind utility names. The fallback `#ffffff` covers the case where no Tailwind v4 `--color-white` token is registered.)

- [ ] **Step 2: Verify CSS still parses (start dev server briefly)**

Run: `npm run dev` in a separate terminal, navigate to `/admin/tran-dau` (any tracker page), confirm no console errors and styles still render. Stop the server.

- [ ] **Step 3: Commit**

```bash
git add app/globals.css
git -c commit.gpgsign=false commit -m "style(tracker): add pulse-green/pulse-red keyframes"
```

---

## Phase C — Pulse highlight system in `Tracker.tsx`

### Task 4: Add `recentBumps` state + `bumpRecent` helper + auto-clear

**Files:**
- Modify: `app/admin/tran-dau/[matchId]/track/Tracker.tsx`

- [ ] **Step 1: Add the bump state and ref-based timer map near other `useState` calls**

Inside the `Tracker` component, just below the existing `useState` block (after `retrying`):

```ts
const [recentBumps, setRecentBumps] = useState<Record<string, { delta: 1 | -1; nonce: number }>>({});
const bumpTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

const bumpRecent = useCallback((pid: string, key: keyof Tally, delta: 1 | -1) => {
  const k = `${pid}:${key}`;
  setRecentBumps(prev => {
    const prevNonce = prev[k]?.nonce ?? 0;
    return { ...prev, [k]: { delta, nonce: prevNonce + 1 } };
  });
  const existing = bumpTimers.current.get(k);
  if (existing) clearTimeout(existing);
  const t = setTimeout(() => {
    setRecentBumps(prev => {
      if (!(k in prev)) return prev;
      const rest = { ...prev };
      delete rest[k];
      return rest;
    });
    bumpTimers.current.delete(k);
  }, 1200);
  bumpTimers.current.set(k, t);
}, []);

useEffect(() => {
  const timers = bumpTimers.current;
  return () => {
    timers.forEach(t => clearTimeout(t));
    timers.clear();
  };
}, []);
```

Add the missing imports at the top of the file:

```ts
import { useCallback, useEffect, useRef, useState } from 'react';
```

(`useRef` and `useCallback` were not previously imported.)

- [ ] **Step 2: Type-check**

Run: `npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add app/admin/tran-dau/[matchId]/track/Tracker.tsx
git -c commit.gpgsign=false commit -m "feat(tracker): add recentBumps state + auto-clear"
```

### Task 5: Wire `bumpRecent` into all ACTIVE_POINT stamp paths

**Files:**
- Modify: `app/admin/tran-dau/[matchId]/track/Tracker.tsx`

- [ ] **Step 1: Update the ACTIVE_POINT direct-stamp branch of `tap`**

Locate the `tap` handler inside the `ACTIVE_POINT` branch (around line 343). After the `setPhase` for the direct stamp (the fallthrough case for `d` / `stl`), add a `bumpRecent` call:

```ts
const tap = (pid: string, key: keyof Tally) => {
  if (key === 'g') {
    setPhase({ kind: 'GOAL_PROMPT', scorer: pid, activePoint: ap });
    return;
  }
  if (key === 'a') {
    setPhase({ kind: 'ASSIST_PROMPT', assister: pid, activePoint: ap });
    return;
  }
  if (key === 'b') {
    setPhase({ kind: 'BLOCK_PROMPT', defender: pid, activePoint: ap });
    return;
  }
  if (key === 'ta') {
    setPhase({ kind: 'THROWAWAY_PROMPT', thrower: pid, activePoint: ap });
    return;
  }
  setPhase({
    ...ap,
    tallies: applyTap(ap.tallies, pid, key, +1),
    lastEvent: { pid, key },
  });
  bumpRecent(pid, key, +1);
};
```

- [ ] **Step 2: Update `undoTap` for red pulse**

In the same ACTIVE_POINT branch, modify `undoTap`:

```ts
const undoTap = () => {
  if (!ap.lastEvent) return;
  let nextTallies = applyTap(ap.tallies, ap.lastEvent.pid, ap.lastEvent.key, -1);
  bumpRecent(ap.lastEvent.pid, ap.lastEvent.key, -1);
  if (ap.lastEvent.pair) {
    nextTallies = applyTap(nextTallies, ap.lastEvent.pair.pid, ap.lastEvent.pair.key, -1);
    bumpRecent(ap.lastEvent.pair.pid, ap.lastEvent.pair.key, -1);
  }
  setPhase({
    ...ap,
    tallies: nextTallies,
    lastEvent: null,
  });
};
```

- [ ] **Step 3: Update `BLOCK_PROMPT` `pickThrower` resolver**

In the `phase.kind === 'BLOCK_PROMPT'` branch (~line 519), update `pickThrower`:

```ts
const pickThrower = (thrower: string) => {
  const t1 = applyTap(bp.activePoint.tallies, bp.defender, 'b', +1);
  const t2 = applyTap(t1, thrower, 'ta', +1);
  bumpRecent(bp.defender, 'b', +1);
  bumpRecent(thrower, 'ta', +1);
  setPhase({
    ...bp.activePoint,
    tallies: t2,
    lastEvent: { pid: bp.defender, key: 'b', pair: { pid: thrower, key: 'ta' } },
  });
};
```

- [ ] **Step 4: Update `THROWAWAY_PROMPT` `pickDefender` and `skip` resolvers**

In the `phase.kind === 'THROWAWAY_PROMPT'` branch (~line 559):

```ts
const pickDefender = (defender: string) => {
  const t1 = applyTap(tp.activePoint.tallies, tp.thrower, 'ta', +1);
  const t2 = applyTap(t1, defender, 'b', +1);
  bumpRecent(tp.thrower, 'ta', +1);
  bumpRecent(defender, 'b', +1);
  setPhase({
    ...tp.activePoint,
    tallies: t2,
    lastEvent: { pid: tp.thrower, key: 'ta', pair: { pid: defender, key: 'b' } },
  });
};

const skip = () => {
  const t1 = applyTap(tp.activePoint.tallies, tp.thrower, 'ta', +1);
  bumpRecent(tp.thrower, 'ta', +1);
  setPhase({
    ...tp.activePoint,
    tallies: t1,
    lastEvent: { pid: tp.thrower, key: 'ta' },
  });
};
```

- [ ] **Step 5: Type-check and run tests**

Run: `npx tsc --noEmit && npm test`
Expected: no type errors, all tests pass.

- [ ] **Step 6: Commit**

```bash
git add app/admin/tran-dau/[matchId]/track/Tracker.tsx
git -c commit.gpgsign=false commit -m "feat(tracker): pulse bumps on direct-stamp + paired-prompt stamps"
```

### Task 6: Apply pulse CSS class in `PlayerRows`

**Files:**
- Modify: `app/admin/tran-dau/[matchId]/track/Tracker.tsx`

- [ ] **Step 1: Thread `recentBumps` into `PlayerRows`**

Update the `PlayerRows` component signature and props in `Tracker.tsx` (~line 651):

```ts
function PlayerRows({
  team, line, tallies, roster, onTap, onSub, recentBumps, interactive = true,
}: {
  team: 'green' | 'red';
  line: string[];
  tallies: Record<string, Tally>;
  roster: RosterEntry[];
  onTap: (pid: string, key: keyof Tally) => void;
  onSub: (pid: string) => void;
  recentBumps: Record<string, { delta: 1 | -1; nonce: number }>;
  interactive?: boolean;
}) {
  const KEYS: Array<{ k: keyof Tally; label: string }> = [
    { k: 'g',   label: 'G' },
    { k: 'a',   label: 'A' },
    { k: 'b',   label: 'B' },
    { k: 'ta',  label: 'TA' },
    { k: 'd',   label: 'Dr' },
    { k: 'stl', label: 'STL' },
  ];
  return (
    <div className="flex flex-col gap-1.5">
      <h4 className={`font-sans text-[10px] font-extrabold uppercase tracking-wider ${team === 'green' ? 'text-green-700' : 'text-red-500'}`}>
        {team === 'green' ? 'TURTLE' : 'DRAGON'}
      </h4>
      {line.map(pid => {
        const name = roster.find(r => r.player_id === pid)?.name ?? pid;
        const t = tallies[pid] ?? emptyTally();
        return (
          <div key={pid} className="flex items-center gap-1 rounded-lg border border-ink-200 bg-white px-2 py-1.5">
            <button
              type="button"
              onClick={() => onSub(pid)}
              disabled={!interactive}
              className="rounded-md border border-ink-900 bg-white px-1.5 py-1 font-sans text-[10px] font-extrabold uppercase text-ink-700 disabled:opacity-60"
            >
              ↔
            </button>
            <span className="flex-1 truncate font-sans text-[12px] font-bold text-ink-900">{name}</span>
            {KEYS.map(({ k, label }) => {
              const bump = recentBumps[`${pid}:${k}`];
              const pulseClass = bump
                ? (bump.delta === 1 ? 'huc-pulse-green' : 'huc-pulse-red')
                : '';
              return (
                <button
                  key={`${k}:${bump?.nonce ?? 0}`}
                  type="button"
                  onClick={() => onTap(pid, k)}
                  disabled={!interactive}
                  aria-disabled={!interactive}
                  className={`min-w-[34px] rounded-md border border-ink-900 bg-white px-1.5 py-1 font-sans text-[11px] font-extrabold text-ink-900 ${pulseClass} disabled:cursor-default`}
                >
                  {label}{t[k] > 0 ? ` ${t[k]}` : ''}
                </button>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
```

- [ ] **Step 2: Pass `recentBumps` at every `PlayerRows` call site**

In the ACTIVE_POINT branch (~line 388):

```tsx
<PlayerRows team="green" line={ap.lineGreen} tallies={ap.tallies} roster={initial.roster} onTap={tap} onSub={onSub} recentBumps={recentBumps} />
<PlayerRows team="red"   line={ap.lineRed}   tallies={ap.tallies} roster={initial.roster} onTap={tap} onSub={onSub} recentBumps={recentBumps} />
```

(REVIEW_POINT call sites get added in Phase E with `interactive={false}`.)

- [ ] **Step 3: Type-check, run dev, smoke**

Run: `npx tsc --noEmit`
Expected: no errors.

Optional manual smoke: start `npm run dev`, navigate to a tracker page with an in-progress match, stamp a `D` or `STL` — observe ~1s green fade on the tapped cell.

- [ ] **Step 4: Commit**

```bash
git add app/admin/tran-dau/[matchId]/track/Tracker.tsx
git -c commit.gpgsign=false commit -m "feat(tracker): render pulse-green/red classes on stat cells"
```

---

## Phase D — Cooldown lock

### Task 7: Add cooldown ref + lock-set on stamps + lock-check in tap handler + lock-clear paths

**Files:**
- Modify: `app/admin/tran-dau/[matchId]/track/Tracker.tsx`

- [ ] **Step 1: Add the cooldown ref next to `bumpTimers`**

Inside `Tracker`, near the other refs:

```ts
const cooldowns = useRef<Map<string, number>>(new Map());

const COOLDOWN_MS = 5000;

const setCooldown = (pid: string, key: keyof Tally) => {
  cooldowns.current.set(`${pid}:${key}`, Date.now() + COOLDOWN_MS);
};

const isLocked = (pid: string, key: keyof Tally) => {
  const expiry = cooldowns.current.get(`${pid}:${key}`);
  return !!(expiry && expiry > Date.now());
};

const clearCooldown = (pid: string, key: keyof Tally) => {
  cooldowns.current.delete(`${pid}:${key}`);
};
```

- [ ] **Step 2: Lock-check in the ACTIVE_POINT `tap` handler**

Update `tap` (already modified in Task 5):

```ts
const tap = (pid: string, key: keyof Tally) => {
  if (isLocked(pid, key)) return;
  if (key === 'g') {
    setPhase({ kind: 'GOAL_PROMPT', scorer: pid, activePoint: ap });
    return;
  }
  if (key === 'a') {
    setPhase({ kind: 'ASSIST_PROMPT', assister: pid, activePoint: ap });
    return;
  }
  if (key === 'b') {
    setPhase({ kind: 'BLOCK_PROMPT', defender: pid, activePoint: ap });
    return;
  }
  if (key === 'ta') {
    setPhase({ kind: 'THROWAWAY_PROMPT', thrower: pid, activePoint: ap });
    return;
  }
  setPhase({
    ...ap,
    tallies: applyTap(ap.tallies, pid, key, +1),
    lastEvent: { pid, key },
  });
  bumpRecent(pid, key, +1);
  setCooldown(pid, key);
};
```

(The cooldown for G/A/B/TA is set after the prompt resolves — at the actual stamp commit point — not when the prompt opens. This is intentional: re-opening the same prompt before resolution is harmless and a single GOAL_PROMPT can only resolve one stamp anyway.)

- [ ] **Step 3: Lock-set in prompt-resolution stamps**

`BLOCK_PROMPT.pickThrower`:

```ts
const pickThrower = (thrower: string) => {
  const t1 = applyTap(bp.activePoint.tallies, bp.defender, 'b', +1);
  const t2 = applyTap(t1, thrower, 'ta', +1);
  bumpRecent(bp.defender, 'b', +1);
  bumpRecent(thrower, 'ta', +1);
  setCooldown(bp.defender, 'b');
  setCooldown(thrower, 'ta');
  setPhase({
    ...bp.activePoint,
    tallies: t2,
    lastEvent: { pid: bp.defender, key: 'b', pair: { pid: thrower, key: 'ta' } },
  });
};
```

`THROWAWAY_PROMPT.pickDefender`:

```ts
const pickDefender = (defender: string) => {
  const t1 = applyTap(tp.activePoint.tallies, tp.thrower, 'ta', +1);
  const t2 = applyTap(t1, defender, 'b', +1);
  bumpRecent(tp.thrower, 'ta', +1);
  bumpRecent(defender, 'b', +1);
  setCooldown(tp.thrower, 'ta');
  setCooldown(defender, 'b');
  setPhase({
    ...tp.activePoint,
    tallies: t2,
    lastEvent: { pid: tp.thrower, key: 'ta', pair: { pid: defender, key: 'b' } },
  });
};
```

`THROWAWAY_PROMPT.skip`:

```ts
const skip = () => {
  const t1 = applyTap(tp.activePoint.tallies, tp.thrower, 'ta', +1);
  bumpRecent(tp.thrower, 'ta', +1);
  setCooldown(tp.thrower, 'ta');
  setPhase({
    ...tp.activePoint,
    tallies: t1,
    lastEvent: { pid: tp.thrower, key: 'ta' },
  });
};
```

(`commitPoint` lock-set will be added when REVIEW_POINT lands in Phase E. For now G/A taps via prompt-then-commit still get covered there.)

- [ ] **Step 4: Lock-clear in `undoTap`**

In the ACTIVE_POINT branch:

```ts
const undoTap = () => {
  if (!ap.lastEvent) return;
  let nextTallies = applyTap(ap.tallies, ap.lastEvent.pid, ap.lastEvent.key, -1);
  bumpRecent(ap.lastEvent.pid, ap.lastEvent.key, -1);
  clearCooldown(ap.lastEvent.pid, ap.lastEvent.key);
  if (ap.lastEvent.pair) {
    nextTallies = applyTap(nextTallies, ap.lastEvent.pair.pid, ap.lastEvent.pair.key, -1);
    bumpRecent(ap.lastEvent.pair.pid, ap.lastEvent.pair.key, -1);
    clearCooldown(ap.lastEvent.pair.pid, ap.lastEvent.pair.key);
  }
  setPhase({
    ...ap,
    tallies: nextTallies,
    lastEvent: null,
  });
};
```

- [ ] **Step 5: Lock-clear on new point boundary (`takeField`)**

Update `takeField`:

```ts
function takeField() {
  setPhase(prev => {
    if (prev.kind !== 'LINE_SELECT' || prev.green.length !== 5 || prev.red.length !== 5) return prev;
    cooldowns.current.clear();
    return {
      kind: 'ACTIVE_POINT',
      lineGreen: prev.green,
      lineRed: prev.red,
      participantsGreen: [...prev.green],
      participantsRed:   [...prev.red],
      tallies: {},
      lastEvent: null,
    };
  });
}
```

Note: `setPhase` updater is not the ideal place to mutate the ref because React's strict-mode double-invocation can call updaters twice. Move the `cooldowns.current.clear()` out of the updater:

```ts
function takeField() {
  setPhase(prev => {
    if (prev.kind !== 'LINE_SELECT' || prev.green.length !== 5 || prev.red.length !== 5) return prev;
    return {
      kind: 'ACTIVE_POINT',
      lineGreen: prev.green,
      lineRed: prev.red,
      participantsGreen: [...prev.green],
      participantsRed:   [...prev.red],
      tallies: {},
      lastEvent: null,
    };
  });
  cooldowns.current.clear();
}
```

The clear runs even if the guard fails — harmless since the only way to call `takeField` is from the LINE_SELECT button with both teams at 5.

- [ ] **Step 6: Lock-clear in `popLast` (IDLE history undo)**

Update the `popLast` function at the bottom of `Tracker.tsx` (~line 801) to accept and clear cooldowns. Easiest: inline the clear at the call site instead of plumbing the ref through. In the IDLE branch (~line 250):

```tsx
<History points={points} roster={initial.roster} onPopLast={() => {
  cooldowns.current.clear();
  void popLast(initial.matchId, setPoints, setGreenScore, setRedScore);
}} />
```

- [ ] **Step 7: Type-check + tests**

Run: `npx tsc --noEmit && npm test`
Expected: no errors, all tests pass.

- [ ] **Step 8: Commit**

```bash
git add app/admin/tran-dau/[matchId]/track/Tracker.tsx
git -c commit.gpgsign=false commit -m "feat(tracker): 5s per-(player,key) cooldown lock with silent ignore"
```

---

## Phase E — `REVIEW_POINT` phase

### Task 8: Extend the `Phase` discriminated union + `commitPoint` signature

**Files:**
- Modify: `app/admin/tran-dau/[matchId]/track/Tracker.tsx`

- [ ] **Step 1: Add the `REVIEW_POINT` variant + `StampEvent` import**

Near the top of `Tracker.tsx` update imports:

```ts
import { applyTap, emptyTally, buildPairedStamps, type Tally, type StampEvent } from '@/lib/tracker-stamps';
```

In the `Phase` type union (~line 39), add the new variant:

```ts
type Phase =
  | { kind: 'IDLE' }
  | { kind: 'LINE_SELECT'; green: string[]; red: string[] }
  | ActivePoint
  | { kind: 'GOAL_PROMPT'; scorer: string; activePoint: ActivePoint }
  | { kind: 'CALLAHAN_PROMPT'; scorer: string; scorerTeam: 'green' | 'red'; activePoint: ActivePoint }
  | { kind: 'ASSIST_PROMPT'; assister: string; activePoint: ActivePoint }
  | { kind: 'BLOCK_PROMPT'; defender: string; activePoint: ActivePoint }
  | { kind: 'THROWAWAY_PROMPT'; thrower: string; activePoint: ActivePoint }
  | {
      kind: 'REVIEW_POINT';
      committedPointNumber: number;
      scorerTeam: 'green' | 'red';
      activePointSnapshot: ActivePoint;
      pairedStamps: StampEvent[];
    };
```

- [ ] **Step 2: Extend `commitPoint` to thread through `callahanThrower`**

The existing `commitPoint(activePoint, scorer, scorerTeam, assist, callahan)` doesn't know which opposing player threw the Callahan-intercepted disc. That stamp is currently applied inside `CALLAHAN_PROMPT.pickThrower` before calling `commitPoint`. We need it explicitly so `buildPairedStamps` can include it.

Update the function signature:

```ts
function commitPoint(
  activePoint: ActivePoint,
  scorer: string,
  scorerTeam: 'green' | 'red',
  assist: string | null,
  callahan: boolean,
  callahanThrower: string | null,
) {
  // ... existing body, but at the end (non-edit branch):
}
```

Update `CALLAHAN_PROMPT.pickThrower` to pass it instead of stamping TA itself:

```ts
const pickThrower = (thrower: string) => {
  commitPoint(cp.activePoint, cp.scorer, cp.scorerTeam, null, true, thrower);
};
```

Inside `commitPoint`, the existing "build `withCallahan`" step needs to also stamp the TA for the thrower when `callahan && callahanThrower`. Replace the current sequence (~line 131):

```ts
const withScore = applyTap(activePoint.tallies, scorer, 'g', +1);
const withAssist = assist ? applyTap(withScore, assist, 'a', +1) : withScore;
const withCallahan = callahan ? applyTap(withAssist, scorer, 'c', +1) : withAssist;
const withCallahanTA = (callahan && callahanThrower)
  ? applyTap(withCallahan, callahanThrower, 'ta', +1)
  : withCallahan;
```

Then use `withCallahanTA` everywhere `withCallahan` was used below.

Update all `commitPoint` call sites that previously passed 5 args to pass 6:

- `GOAL_PROMPT` teammates pick: `commitPoint(gp.activePoint, gp.scorer, scorerTeam, assist, false, null)`
- `ASSIST_PROMPT.pickScorer`: `commitPoint(ap.activePoint, scorer, assisterTeam, ap.assister, false, null)`
- (Callahan call site already updated above.)

- [ ] **Step 3: Replace `setPhase({ kind: 'IDLE' })` at the end of `commitPoint` with `setPhase(REVIEW_POINT)`** (non-edit branch only)

Inside the non-edit branch of `commitPoint`, after enqueuing the POST and updating IDB:

```ts
const newPoints = [...points, point];
setPoints(newPoints);
setGreenScore(newPoints.filter(p => p.scoring_team === 'green').length);
setRedScore(newPoints.filter(p => p.scoring_team === 'red').length);

void trackerDb().matchCache.update(initial.matchId, { points: newPoints });
void enqueue({ matchId: initial.matchId, op: { op: 'POST', payload: point }, client_uuid: point.client_uuid });
void requestBackgroundSync(initial.matchId);
void flushOutbox(initial.matchId);

const pairedStamps = buildPairedStamps({
  scorer,
  assist,
  callahan,
  callahanThrower,
});
pairedStamps.forEach(s => {
  bumpRecent(s.pid, s.key, +1);
  setCooldown(s.pid, s.key);
});

setPhase({
  kind: 'REVIEW_POINT',
  committedPointNumber: point.point_number,
  scorerTeam,
  activePointSnapshot: activePoint,
  pairedStamps,
});
```

The edit-mode branch (`editingPointNumber !== null`) keeps its `setPhase({ kind: 'IDLE' })` and is unaffected.

- [ ] **Step 4: Type-check**

Run: `npx tsc --noEmit`
Expected: no errors. The compiler will flag any `commitPoint` call site you missed.

- [ ] **Step 5: Run tests**

Run: `npm test`
Expected: all previously passing tests still pass. (No new tests yet — phase F adds component-level coverage.)

- [ ] **Step 6: Commit**

```bash
git add app/admin/tran-dau/[matchId]/track/Tracker.tsx
git -c commit.gpgsign=false commit -m "feat(tracker): commit transitions to REVIEW_POINT phase"
```

### Task 9: Render `REVIEW_POINT` phase

**Files:**
- Modify: `app/admin/tran-dau/[matchId]/track/Tracker.tsx`

- [ ] **Step 1: Add the render branch before the final `return null`**

Insert after the `THROWAWAY_PROMPT` branch (~line 602) and before `return null`:

```tsx
if (phase.kind === 'REVIEW_POINT') {
  const rp = phase;
  const committedPoint = points.find(p => p.point_number === rp.committedPointNumber);

  const scorerStamp = rp.pairedStamps.find(s => s.key === 'g');
  const assistStamp = rp.pairedStamps.find(s => s.key === 'a');
  const callahanThrowerStamp = rp.pairedStamps.find(s => s.key === 'ta');
  const isCallahan = rp.pairedStamps.some(s => s.key === 'c');

  const nameOf = (pid: string | undefined) =>
    pid ? (initial.roster.find(r => r.player_id === pid)?.name ?? pid) : null;

  const scorerName = nameOf(scorerStamp?.pid);
  const assistName = nameOf(assistStamp?.pid);
  const throwerName = nameOf(callahanThrowerStamp?.pid);

  const onUndo = () => {
    rp.pairedStamps.forEach(s => {
      bumpRecent(s.pid, s.key, -1);
      clearCooldown(s.pid, s.key);
    });
    void popLast(initial.matchId, setPoints, setGreenScore, setRedScore);
    setPhase({ kind: 'ACTIVE_POINT', ...rp.activePointSnapshot });
  };

  const onContinue = () => setPhase({ kind: 'IDLE' });

  return (
    <div className="flex flex-col gap-3 px-4 py-5">
      <ScoreHeader green={greenScore} red={redScore} />
      <div className="font-sans text-[11px] font-extrabold uppercase tracking-wider text-ink-500">
        Điểm {rp.committedPointNumber} · Vừa ghi
      </div>
      <div className="rounded-xl border-2 border-ink-900 bg-yellow-500 px-4 py-3 shadow-[0_2px_0_var(--color-ink-900)]">
        <span className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-900">
          {isCallahan ? 'CALLAHAN' : 'GOAL'}
        </span>
        <div className="font-display text-xl font-black italic">
          {scorerName} ({rp.scorerTeam === 'green' ? 'TURTLE' : 'DRAGON'})
        </div>
        {assistName && (
          <div className="font-sans text-[12px] font-bold text-ink-900">
            Hỗ trợ: {assistName}
          </div>
        )}
        {isCallahan && throwerName && (
          <div className="font-sans text-[12px] font-bold text-ink-900">
            TA: {throwerName}
          </div>
        )}
      </div>
      {committedPoint && (
        <>
          <PlayerRows
            team="green"
            line={committedPoint.participants_green.slice(0, 5)}
            tallies={rp.activePointSnapshot.tallies}
            roster={initial.roster}
            onTap={() => {}}
            onSub={() => {}}
            recentBumps={recentBumps}
            interactive={false}
          />
          <PlayerRows
            team="red"
            line={committedPoint.participants_red.slice(0, 5)}
            tallies={rp.activePointSnapshot.tallies}
            roster={initial.roster}
            onTap={() => {}}
            onSub={() => {}}
            recentBumps={recentBumps}
            interactive={false}
          />
        </>
      )}
      <div className="flex gap-2">
        <AdminButton fullWidth variant="danger" onClick={onUndo}>Hoàn tác</AdminButton>
        <AdminButton fullWidth variant="primary" onClick={onContinue}>Tiếp tục</AdminButton>
      </div>
    </div>
  );
}
```

Note on `tallies` passed to `PlayerRows`: we render the **pre-commit** snapshot's tallies so cells show their value before the goal stamps landed. The pulse classes still fire (via `recentBumps`) for the just-incremented stats, visually conveying "these stats just bumped up." When the user hits `Hoàn tác`, the red pulses fire and the phase swaps to ACTIVE_POINT carrying the same snapshot tallies — no visible jump.

Alternative consideration: if you'd rather show the post-commit numbers in the review screen, swap `rp.activePointSnapshot.tallies` for a derived `withStampsApplied = applyStamps(rp.activePointSnapshot.tallies, rp.pairedStamps, +1)`. Spec section 3 leaves both readings defensible; the snapshot reading is simpler and matches the green-pulse-on-empty-cell heuristic. Either is acceptable.

- [ ] **Step 2: Type-check**

Run: `npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 3: Manual smoke**

Run: `npm run dev`. Open the tracker for an in-progress match. Start a point, stamp the line, tap `G` on a green player, pick an assister. Confirm:
- Score updates immediately
- REVIEW_POINT screen renders with `Điểm N · Vừa ghi` header
- Pulse green on the scorer's `G` cell and assister's `A` cell
- `Tiếp tục` returns to IDLE with the point in history
- `Hoàn tác` (restart from IDLE → new point) decrements score, returns to ACTIVE_POINT with the same line, red pulse briefly visible

- [ ] **Step 4: Commit**

```bash
git add app/admin/tran-dau/[matchId]/track/Tracker.tsx
git -c commit.gpgsign=false commit -m "feat(tracker): render REVIEW_POINT phase with paired undo"
```

---

## Phase F — Component test infrastructure

The spec calls for component-level smoke tests. The repo currently has no jsdom or RTL setup. These tasks add the minimum infra.

### Task 10: Install jsdom + React Testing Library + fake-indexeddb

**Files:**
- Modify: `package.json`
- Modify: `package-lock.json`

- [ ] **Step 1: Install dev dependencies**

Run:

```bash
npm install -D jsdom @testing-library/react @testing-library/user-event @testing-library/jest-dom fake-indexeddb
```

Expected: deps added; no peer-dep errors. Versions resolve against React 19 (`@testing-library/react@16+` supports React 19; `user-event@14+`).

- [ ] **Step 2: Verify install**

Run: `npm test`
Expected: existing tests still pass (new deps not yet wired up — they shouldn't affect node-env unit tests).

- [ ] **Step 3: Commit**

```bash
git add package.json package-lock.json
git -c commit.gpgsign=false commit -m "test: add jsdom + RTL + fake-indexeddb for tracker component tests"
```

### Task 11: Configure Vitest for mixed node + jsdom envs

**Files:**
- Modify: `vitest.config.ts`
- Create: `vitest.setup.ts`

- [ ] **Step 1: Update `vitest.config.ts`**

Replace contents with:

```ts
import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  test: {
    globals: false,
    environment: 'node',
    setupFiles: ['./vitest.setup.ts'],
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
    },
  },
});
```

(Vitest 4 removed `environmentMatchGlobs`. Per-file environment is selected via a `// @vitest-environment jsdom` docblock at the top of the test file — see Task 12.)

- [ ] **Step 2: Create `vitest.setup.ts`**

```ts
import '@testing-library/jest-dom/vitest';
import 'fake-indexeddb/auto';
```

(`fake-indexeddb/auto` registers a global `indexedDB` shim and is safe to load even in node-env tests that don't use it.)

- [ ] **Step 3: Run the existing suite**

Run: `npm test`
Expected: all previously passing tests still pass.

- [ ] **Step 4: Commit**

```bash
git add vitest.config.ts vitest.setup.ts
git -c commit.gpgsign=false commit -m "test: wire jsdom + jest-dom + fake-indexeddb into vitest config"
```

### Task 12: Write component smoke tests for Tracker

**Files:**
- Create: `app/admin/tran-dau/[matchId]/track/__tests__/Tracker.test.tsx`

- [ ] **Step 1: Add the test file**

```tsx
// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, within, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { indexedDB } from 'fake-indexeddb';
import Tracker from '../Tracker';
import type { CachedPoint } from '@/lib/idb/db';

// fake-indexeddb/auto sets globalThis.indexedDB; assign explicitly for some test env quirks.
(globalThis as any).indexedDB = indexedDB;

const roster = [
  { player_id: 'g1', name: 'Green One',   team: 'green' as const },
  { player_id: 'g2', name: 'Green Two',   team: 'green' as const },
  { player_id: 'g3', name: 'Green Three', team: 'green' as const },
  { player_id: 'g4', name: 'Green Four',  team: 'green' as const },
  { player_id: 'g5', name: 'Green Five',  team: 'green' as const },
  { player_id: 'r1', name: 'Red One',     team: 'red' as const },
  { player_id: 'r2', name: 'Red Two',     team: 'red' as const },
  { player_id: 'r3', name: 'Red Three',   team: 'red' as const },
  { player_id: 'r4', name: 'Red Four',    team: 'red' as const },
  { player_id: 'r5', name: 'Red Five',    team: 'red' as const },
];

function renderTracker(overrides: Partial<React.ComponentProps<typeof Tracker>['initial']> = {}) {
  return render(
    <Tracker
      initial={{
        matchId: 1,
        weekNumber: 1,
        matchNumber: 1,
        date: '22/05/2026',
        greenScore: 0,
        redScore: 0,
        status: 'upcoming',
        roster,
        points: [] as CachedPoint[],
        ...overrides,
      }}
    />,
  );
}

async function startPoint(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: /Bắt đầu điểm/ }));
  for (const p of ['Green One', 'Green Two', 'Green Three', 'Green Four', 'Green Five']) {
    await user.click(screen.getByRole('button', { name: p }));
  }
  for (const p of ['Red One', 'Red Two', 'Red Three', 'Red Four', 'Red Five']) {
    await user.click(screen.getByRole('button', { name: p }));
  }
  await user.click(screen.getByRole('button', { name: /Vào sân/ }));
}

describe('Tracker REVIEW_POINT flow', () => {
  beforeEach(() => {
    // Clear fake IDB between tests
    indexedDB.deleteDatabase('huc-tracker');
  });

  it('renders review screen after assisted goal commit', async () => {
    const user = userEvent.setup();
    renderTracker();
    await startPoint(user);

    // Tap G on Green One to open GOAL_PROMPT
    const greenOneRow = screen.getByText('Green One').closest('div')!;
    await user.click(within(greenOneRow).getByRole('button', { name: /^G/ }));

    // GOAL_PROMPT shows; pick assister Green Two
    await user.click(screen.getByRole('button', { name: 'Green Two' }));

    // REVIEW_POINT visible
    expect(screen.getByText(/Điểm 1 · Vừa ghi/)).toBeInTheDocument();
    expect(screen.getByText('Hỗ trợ: Green Two')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Hoàn tác' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tiếp tục' })).toBeInTheDocument();
  });

  it('continue from review returns to IDLE with the point in history', async () => {
    const user = userEvent.setup();
    renderTracker();
    await startPoint(user);
    const greenOneRow = screen.getByText('Green One').closest('div')!;
    await user.click(within(greenOneRow).getByRole('button', { name: /^G/ }));
    await user.click(screen.getByRole('button', { name: 'Green Two' }));

    await user.click(screen.getByRole('button', { name: 'Tiếp tục' }));

    expect(screen.getByText(/Bắt đầu điểm 2/)).toBeInTheDocument();
    expect(screen.getByText(/Lịch sử \(1\)/)).toBeInTheDocument();
    expect(screen.getByText(/Điểm 1/)).toBeInTheDocument();
  });

  it('undo from review restores ACTIVE_POINT with line preserved', async () => {
    const user = userEvent.setup();
    renderTracker();
    await startPoint(user);
    const greenOneRow = screen.getByText('Green One').closest('div')!;
    await user.click(within(greenOneRow).getByRole('button', { name: /^G/ }));
    await user.click(screen.getByRole('button', { name: 'Green Two' }));

    await user.click(screen.getByRole('button', { name: 'Hoàn tác' }));

    expect(screen.getByText(/Điểm 1 · Đang diễn/)).toBeInTheDocument();
    expect(screen.getByText('Green One')).toBeInTheDocument();
    expect(screen.getByText('Green Five')).toBeInTheDocument();
  });
});

describe('Tracker cooldown lock', () => {
  beforeEach(() => {
    indexedDB.deleteDatabase('huc-tracker');
  });

  it('silently ignores second D tap within 5s on same player', async () => {
    const user = userEvent.setup();
    renderTracker();
    await startPoint(user);

    const greenOneRow = screen.getByText('Green One').closest('div')!;
    const dButton = within(greenOneRow).getByRole('button', { name: /^Dr/ });
    await user.click(dButton);
    // Tally should now read "Dr 1"
    expect(within(greenOneRow).getByRole('button', { name: /^Dr 1$/ })).toBeInTheDocument();

    // Second rapid tap — should not increment
    await user.click(within(greenOneRow).getByRole('button', { name: /^Dr 1$/ }));
    // Still 1
    expect(within(greenOneRow).getByRole('button', { name: /^Dr 1$/ })).toBeInTheDocument();
    expect(within(greenOneRow).queryByRole('button', { name: /^Dr 2$/ })).toBeNull();
  });

  it('clears cooldown when undo is used and allows re-tap', async () => {
    const user = userEvent.setup();
    renderTracker();
    await startPoint(user);

    const greenOneRow = screen.getByText('Green One').closest('div')!;
    await user.click(within(greenOneRow).getByRole('button', { name: /^Dr/ }));
    await user.click(screen.getByRole('button', { name: /Làm lại lần cuối/ }));
    // Tally clears
    expect(within(greenOneRow).getByRole('button', { name: /^Dr$/ })).toBeInTheDocument();

    // Re-tap should now succeed because undo cleared the lock
    await user.click(within(greenOneRow).getByRole('button', { name: /^Dr$/ }));
    expect(within(greenOneRow).getByRole('button', { name: /^Dr 1$/ })).toBeInTheDocument();
  });
});

describe('Tracker pulse classes', () => {
  beforeEach(() => {
    indexedDB.deleteDatabase('huc-tracker');
  });

  it('applies huc-pulse-green class on stamp', async () => {
    const user = userEvent.setup();
    renderTracker();
    await startPoint(user);

    const greenOneRow = screen.getByText('Green One').closest('div')!;
    const dButton = within(greenOneRow).getByRole('button', { name: /^Dr/ });
    await user.click(dButton);
    const dAfter = within(greenOneRow).getByRole('button', { name: /^Dr 1$/ });
    expect(dAfter.className).toContain('huc-pulse-green');
  });

  it('applies huc-pulse-red class on undo', async () => {
    const user = userEvent.setup();
    renderTracker();
    await startPoint(user);

    const greenOneRow = screen.getByText('Green One').closest('div')!;
    await user.click(within(greenOneRow).getByRole('button', { name: /^Dr/ }));
    await user.click(screen.getByRole('button', { name: /Làm lại lần cuối/ }));
    const dCell = within(greenOneRow).getByRole('button', { name: /^Dr$/ });
    expect(dCell.className).toContain('huc-pulse-red');
  });
});
```

Two notes for the implementer:

1. The tests rely on the button text including the stat label (e.g., `D 1`). The current code renders `${label}{t[k] > 0 ? ` ${t[k]}` : ''}` — i.e., `Dr`, `Dr 1`, `Dr 2`. The regex selectors above match that exactly. If you change the cell render format, update the selectors accordingly.

2. `fake-indexeddb/auto` does not perfectly isolate state across tests. The `beforeEach` deleteDatabase call is a safety net; if you observe state bleed, tighten by clearing all object stores explicitly inside `beforeEach`.

- [ ] **Step 2: Run the new tests**

Run: `npm test -- app/admin/tran-dau`
Expected: all 7 tests in the new file pass.

- [ ] **Step 3: Run full suite to make sure nothing regressed**

Run: `npm test`
Expected: all tests pass.

- [ ] **Step 4: Commit**

```bash
git add app/admin/tran-dau/[matchId]/track/__tests__/Tracker.test.tsx
git -c commit.gpgsign=false commit -m "test(tracker): component smoke for review, cooldown, pulse"
```

---

## Phase G — Final manual verification

### Task 13: Field-level manual smoke

**Files:** None (verification only)

- [ ] **Step 1: Start dev + seed**

Run:

```bash
npm run seed:e2e
npm run dev
```

- [ ] **Step 2: Log in as admin**

Visit `/admin/login`, enter password (`ADMIN_PASSWORD` env or default `huc2026`).

- [ ] **Step 3: Open an in-progress match for live tracking**

Navigate to `/admin/ghi-tran`, pick a match, follow into `/admin/tran-dau/<id>/track`.

- [ ] **Step 4: Run the full goal flow**

- Start a point, pick 5 + 5, take the field.
- Tap a few D/STL stats on various players — pulse green visible.
- Rapid double-tap a D button — only one increment lands; no visible feedback on second tap.
- Tap a G on a player. GOAL_PROMPT opens. Pick an assister.
- REVIEW_POINT screen shows `Điểm N · Vừa ghi`, pulse green on scorer G + assister A.
- Tap `Tiếp tục`. Return to IDLE, history shows the point.

- [ ] **Step 5: Run the undo path**

- Start another point with the same line.
- Stamp the goal, hit `Hoàn tác` in review.
- ACTIVE_POINT returns with the same line; score decremented; outbox eventually shows the POST + DELETE round-trip via DevTools → Application → IndexedDB → `huc-tracker.outbox`.

- [ ] **Step 6: Run the Callahan path**

- New point. Tap G on a green player → GOAL_PROMPT → tap `⚡ Callahan` → CALLAHAN_PROMPT → pick a red player as thrower.
- REVIEW_POINT shows `CALLAHAN`, scorer + `TA: <thrower>` lines, pulse green on G + C + TA cells.

- [ ] **Step 7: Run the BLOCK_PROMPT path**

- New point. In ACTIVE_POINT tap B on a green defender → BLOCK_PROMPT → tap a red thrower.
- Both cells (defender's B and thrower's TA) pulse green.
- Cooldown locks both cells for 5s. Rapid re-taps silently ignored.

- [ ] **Step 8: Run offline path**

- DevTools → Network → Offline.
- Stamp a goal → REVIEW_POINT → `Tiếp tục`. Outbox row stays `pending` in IndexedDB.
- Re-enable network. Outbox flushes; row vanishes; server state matches.

- [ ] **Step 9: No commit. Plan complete.**

---

## File summary

**Created:**
- `lib/tracker-stamps.ts` — pure tally helpers (`applyTap`, `applyStamps`, `buildPairedStamps`)
- `lib/__tests__/tracker-stamps.test.ts` — unit tests for above
- `vitest.setup.ts` — jest-dom + fake-indexeddb global setup
- `app/admin/tran-dau/[matchId]/track/__tests__/Tracker.test.tsx` — component smoke tests

**Modified:**
- `app/admin/tran-dau/[matchId]/track/Tracker.tsx` — new REVIEW_POINT phase, pulse + cooldown wiring, prop threading
- `app/globals.css` — pulse keyframes + utility classes
- `vitest.config.ts` — jsdom env match globs + setup file
- `package.json` / `package-lock.json` — jsdom, RTL, fake-indexeddb deps

**Outbox schema:** unchanged. Server API: unchanged.
