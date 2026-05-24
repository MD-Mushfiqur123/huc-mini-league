# Tracker UX/UI Overhaul Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Re-shape `Tracker.tsx` into an action-first guided wizard so admins enter live stats with fewer/larger tap targets and no name-scrolling.

**Architecture:** Pure `tracker-chain` reducer drives chain step transitions (no React, fully unit-testable). Five leaf components (`ActionBar`, `TileGrid`, `ChainSubtitle`, `SubPicker`, `CommitToast`) render the new active-point surface. The eight-phase machine collapses to four (`IDLE | LINE_SELECT | ACTIVE_POINT | REVIEW_POINT`) by folding the four `*_PROMPT` phases into an `ACTIVE_POINT.chain` sub-state.

**Tech Stack:** Next.js 16, React 19, TypeScript, Tailwind v4 (project tokens in `app/globals.css`), Vitest 4 (jsdom for component tests), `@testing-library/react`, `@testing-library/user-event`, Dexie (IDB — untouched), `better-sqlite3` (server — untouched).

**Spec:** `docs/superpowers/specs/2026-05-24-tracker-ux-overhaul-design.md` — read this before starting.

---

## File Map

**Create:**
- `lib/tracker-line-order.ts` — alpha sort helper + slot-preserving swap
- `lib/__tests__/tracker-line-order.test.ts`
- `lib/tracker-chain.ts` — pure chain reducer + payload-to-stamps mapper
- `lib/__tests__/tracker-chain.test.ts`
- `components/tracker/ActionBar.tsx`
- `components/tracker/__tests__/ActionBar.test.tsx`
- `components/tracker/TileGrid.tsx`
- `components/tracker/__tests__/TileGrid.test.tsx`
- `components/tracker/ChainSubtitle.tsx`
- `components/tracker/SubPicker.tsx`
- `components/tracker/CommitToast.tsx`
- `components/tracker/__tests__/CommitToast.test.tsx`
- `app/admin/tran-dau/[matchId]/track/ActivePoint.tsx` — composes the chain wizard

**Modify:**
- `app/admin/tran-dau/[matchId]/track/Tracker.tsx` — fold prompt phases, drop cooldown lock, refit REVIEW_POINT to use `TileGrid`, render `<ActivePoint>` in the ACTIVE_POINT branch
- `app/admin/tran-dau/[matchId]/track/__tests__/Tracker.test.tsx` — rewrite for new chain model

**Leave alone:** `lib/tracker-stamps.ts`, `lib/idb/*`, `lib/scoring.ts`, `lib/mvp.ts`, `public/tracker-sw.js`, server `app/api/matches/[id]/points/route.ts`, public `/tran-dau/[matchId]` page.

---

## Task 1 — Line-order helper (alpha sort + slot-preserving swap)

**Files:**
- Create: `lib/tracker-line-order.ts`
- Test: `lib/__tests__/tracker-line-order.test.ts`

- [ ] **Step 1: Write the failing tests**

```ts
// lib/__tests__/tracker-line-order.test.ts
import { describe, it, expect } from 'vitest';
import { sortByName, swapAtSlot } from '@/lib/tracker-line-order';

type Player = { player_id: string; name: string };

const roster: Player[] = [
  { player_id: 'p1', name: 'Tuất' },
  { player_id: 'p2', name: 'Billy' },
  { player_id: 'p3', name: 'Khôi' },
  { player_id: 'p4', name: 'Đức' },
  { player_id: 'p5', name: 'Anh' },
];

describe('sortByName', () => {
  it('sorts Vietnamese diacritic names with locale collation', () => {
    const ids = sortByName(['p1', 'p2', 'p3', 'p4', 'p5'], roster);
    expect(ids).toEqual(['p5', 'p2', 'p4', 'p3', 'p1']);
  });

  it('returns a new array (immutable input)', () => {
    const input = ['p1', 'p2'];
    const out = sortByName(input, roster);
    expect(out).not.toBe(input);
  });
});

describe('swapAtSlot', () => {
  it('replaces the targeted pid at the same index', () => {
    const line = ['p2', 'p3', 'p1'];
    expect(swapAtSlot(line, 'p3', 'p4')).toEqual(['p2', 'p4', 'p1']);
  });

  it('is a no-op when the outgoing pid is not in the line', () => {
    const line = ['p2', 'p3', 'p1'];
    expect(swapAtSlot(line, 'p9', 'p4')).toEqual(['p2', 'p3', 'p1']);
  });

  it('returns a new array (immutable input)', () => {
    const line = ['p2', 'p3', 'p1'];
    const out = swapAtSlot(line, 'p3', 'p4');
    expect(out).not.toBe(line);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- lib/__tests__/tracker-line-order.test.ts`
Expected: FAIL — `Cannot find module '@/lib/tracker-line-order'`.

- [ ] **Step 3: Implement the helper**

```ts
// lib/tracker-line-order.ts
type NamedPlayer = { player_id: string; name: string };

const collator = new Intl.Collator('vi', { sensitivity: 'base' });

export function sortByName(pids: string[], roster: readonly NamedPlayer[]): string[] {
  const nameOf = (pid: string) =>
    roster.find(r => r.player_id === pid)?.name ?? pid;
  return [...pids].sort((a, b) => collator.compare(nameOf(a), nameOf(b)));
}

export function swapAtSlot(line: readonly string[], outgoing: string, incoming: string): string[] {
  const idx = line.indexOf(outgoing);
  if (idx === -1) return [...line];
  const next = [...line];
  next[idx] = incoming;
  return next;
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- lib/__tests__/tracker-line-order.test.ts`
Expected: PASS — 5 tests passing.

- [ ] **Step 5: Commit**

```bash
git add lib/tracker-line-order.ts lib/__tests__/tracker-line-order.test.ts
git -c commit.gpgsign=false commit -m "feat(tracker): add line-order helper (alpha sort + slot-preserving swap)"
```

---

## Task 2 — Chain reducer skeleton + types

**Files:**
- Create: `lib/tracker-chain.ts`
- Test: `lib/__tests__/tracker-chain.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// lib/__tests__/tracker-chain.test.ts
import { describe, it, expect } from 'vitest';
import { advance, initialChain, type ChainState } from '@/lib/tracker-chain';

describe('initialChain', () => {
  it('is { step: "idle" }', () => {
    expect(initialChain()).toEqual({ step: 'idle' });
  });
});

describe('advance — arm rejected when not idle', () => {
  it('rejects arm input from a non-idle step', () => {
    const armed: ChainState = { step: 'pick_scorer', action: 'score' };
    const out = advance(armed, { kind: 'arm', action: 'ta' });
    expect(out).toEqual({ kind: 'invalid' });
  });
});

describe('advance — cancel/back from idle', () => {
  it('cancel from idle is a no-op (stays idle)', () => {
    const out = advance({ step: 'idle' }, { kind: 'cancel' });
    expect(out).toEqual({ kind: 'next', chain: { step: 'idle' } });
  });

  it('back from idle is invalid', () => {
    const out = advance({ step: 'idle' }, { kind: 'back' });
    expect(out).toEqual({ kind: 'invalid' });
  });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `npm test -- lib/__tests__/tracker-chain.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement the skeleton + idle/arm/cancel handling**

```ts
// lib/tracker-chain.ts
export type Team = 'green' | 'red';

export type ChainAction = 'score' | 'ta' | 'dr' | 'st' | 'cal';

export type ChainState =
  | { step: 'idle' }
  | { step: 'pick_scorer'; action: 'score' }
  | { step: 'pick_assist'; scorer: string; scorerTeam: Team }
  | { step: 'pick_call_scorer' }
  | { step: 'pick_call_thrower'; scorer: string; scorerTeam: Team }
  | { step: 'pick_thrower' }
  | { step: 'pick_block'; thrower: string; throwerTeam: Team }
  | { step: 'pick_solo'; action: 'dr' | 'st' };

export type ChainInput =
  | { kind: 'arm'; action: ChainAction }
  | { kind: 'tile'; pid: string; team: Team }
  | { kind: 'skip' }
  | { kind: 'back' }
  | { kind: 'cancel' };

export type CommitPayload =
  | { kind: 'goal'; scorer: string; scorerTeam: Team; assist: string | null }
  | { kind: 'callahan'; scorer: string; scorerTeam: Team; thrower: string }
  | { kind: 'turnover'; thrower: string; throwerTeam: Team; defender: string | null }
  | { kind: 'solo'; action: 'dr' | 'st'; pid: string };

export type ChainOutcome =
  | { kind: 'next'; chain: ChainState }
  | { kind: 'commit'; payload: CommitPayload; chain: { step: 'idle' } }
  | { kind: 'invalid' };

export function initialChain(): ChainState {
  return { step: 'idle' };
}

export function advance(chain: ChainState, input: ChainInput): ChainOutcome {
  if (input.kind === 'arm') {
    if (chain.step !== 'idle') return { kind: 'invalid' };
    switch (input.action) {
      case 'score': return { kind: 'next', chain: { step: 'pick_scorer', action: 'score' } };
      case 'cal':   return { kind: 'next', chain: { step: 'pick_call_scorer' } };
      case 'ta':    return { kind: 'next', chain: { step: 'pick_thrower' } };
      case 'dr':    return { kind: 'next', chain: { step: 'pick_solo', action: 'dr' } };
      case 'st':    return { kind: 'next', chain: { step: 'pick_solo', action: 'st' } };
    }
  }

  if (input.kind === 'cancel') {
    return { kind: 'next', chain: { step: 'idle' } };
  }

  if (input.kind === 'back') {
    if (chain.step === 'idle') return { kind: 'invalid' };
    // Step-specific back handlers added in later tasks.
    return { kind: 'invalid' };
  }

  // tile / skip handlers added in later tasks
  return { kind: 'invalid' };
}
```

- [ ] **Step 4: Run to verify pass**

Run: `npm test -- lib/__tests__/tracker-chain.test.ts`
Expected: PASS — 4 tests passing.

- [ ] **Step 5: Commit**

```bash
git add lib/tracker-chain.ts lib/__tests__/tracker-chain.test.ts
git -c commit.gpgsign=false commit -m "feat(tracker): scaffold chain reducer + arm/cancel/back base cases"
```

---

## Task 3 — Chain reducer: SCORE flow (scorer → assist → commit)

**Files:**
- Modify: `lib/tracker-chain.ts`
- Modify: `lib/__tests__/tracker-chain.test.ts`

- [ ] **Step 1: Append failing tests for SCORE flow**

Append to `lib/__tests__/tracker-chain.test.ts`:

```ts
describe('SCORE flow', () => {
  it('arms SCORE then picks a scorer (green)', () => {
    const armed = advance({ step: 'idle' }, { kind: 'arm', action: 'score' });
    expect(armed).toEqual({ kind: 'next', chain: { step: 'pick_scorer', action: 'score' } });

    const out = advance(armed.kind === 'next' ? armed.chain : { step: 'idle' },
      { kind: 'tile', pid: 'g3', team: 'green' });
    expect(out).toEqual({
      kind: 'next',
      chain: { step: 'pick_assist', scorer: 'g3', scorerTeam: 'green' },
    });
  });

  it('commits goal with an assist (teammate tap)', () => {
    const chain: ChainState = { step: 'pick_assist', scorer: 'g3', scorerTeam: 'green' };
    const out = advance(chain, { kind: 'tile', pid: 'g1', team: 'green' });
    expect(out).toEqual({
      kind: 'commit',
      payload: { kind: 'goal', scorer: 'g3', scorerTeam: 'green', assist: 'g1' },
      chain: { step: 'idle' },
    });
  });

  it('rejects assist tap from the opposing team', () => {
    const chain: ChainState = { step: 'pick_assist', scorer: 'g3', scorerTeam: 'green' };
    const out = advance(chain, { kind: 'tile', pid: 'r1', team: 'red' });
    expect(out).toEqual({ kind: 'invalid' });
  });

  it('rejects assist tap on the scorer themselves', () => {
    const chain: ChainState = { step: 'pick_assist', scorer: 'g3', scorerTeam: 'green' };
    const out = advance(chain, { kind: 'tile', pid: 'g3', team: 'green' });
    expect(out).toEqual({ kind: 'invalid' });
  });

  it('commits goal with no assist on skip', () => {
    const chain: ChainState = { step: 'pick_assist', scorer: 'g3', scorerTeam: 'green' };
    const out = advance(chain, { kind: 'skip' });
    expect(out).toEqual({
      kind: 'commit',
      payload: { kind: 'goal', scorer: 'g3', scorerTeam: 'green', assist: null },
      chain: { step: 'idle' },
    });
  });

  it('back from pick_assist rewinds to pick_scorer', () => {
    const chain: ChainState = { step: 'pick_assist', scorer: 'g3', scorerTeam: 'green' };
    const out = advance(chain, { kind: 'back' });
    expect(out).toEqual({ kind: 'next', chain: { step: 'pick_scorer', action: 'score' } });
  });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `npm test -- lib/__tests__/tracker-chain.test.ts`
Expected: FAIL — 6 SCORE-flow assertions fail (existing 4 still pass).

- [ ] **Step 3: Extend reducer with SCORE handling**

Replace the closing fallback in `lib/tracker-chain.ts:advance` so the function looks like this (everything before `// tile / skip handlers added in later tasks` is unchanged; replace that comment + final `return`):

```ts
  if (input.kind === 'tile') {
    if (chain.step === 'pick_scorer' && chain.action === 'score') {
      return {
        kind: 'next',
        chain: { step: 'pick_assist', scorer: input.pid, scorerTeam: input.team },
      };
    }
    if (chain.step === 'pick_assist') {
      if (input.team !== chain.scorerTeam) return { kind: 'invalid' };
      if (input.pid === chain.scorer) return { kind: 'invalid' };
      return {
        kind: 'commit',
        payload: { kind: 'goal', scorer: chain.scorer, scorerTeam: chain.scorerTeam, assist: input.pid },
        chain: { step: 'idle' },
      };
    }
  }

  if (input.kind === 'skip') {
    if (chain.step === 'pick_assist') {
      return {
        kind: 'commit',
        payload: { kind: 'goal', scorer: chain.scorer, scorerTeam: chain.scorerTeam, assist: null },
        chain: { step: 'idle' },
      };
    }
    return { kind: 'invalid' };
  }

  if (input.kind === 'back') {
    if (chain.step === 'idle') return { kind: 'invalid' };
    if (chain.step === 'pick_assist') {
      return { kind: 'next', chain: { step: 'pick_scorer', action: 'score' } };
    }
    return { kind: 'invalid' };
  }

  return { kind: 'invalid' };
```

Remove the older `if (input.kind === 'back')` block from Task 2 (the new block above replaces it).

- [ ] **Step 4: Run to verify pass**

Run: `npm test -- lib/__tests__/tracker-chain.test.ts`
Expected: PASS — 10 tests.

- [ ] **Step 5: Commit**

```bash
git add lib/tracker-chain.ts lib/__tests__/tracker-chain.test.ts
git -c commit.gpgsign=false commit -m "feat(tracker): chain reducer — SCORE flow (scorer + assist + skip + back)"
```

---

## Task 4 — Chain reducer: Cal flow

**Files:**
- Modify: `lib/tracker-chain.ts`
- Modify: `lib/__tests__/tracker-chain.test.ts`

- [ ] **Step 1: Append failing tests**

Append to `lib/__tests__/tracker-chain.test.ts`:

```ts
describe('Cal flow', () => {
  it('arms Cal then picks a scorer (green)', () => {
    const out = advance({ step: 'pick_call_scorer' }, { kind: 'tile', pid: 'g3', team: 'green' });
    expect(out).toEqual({
      kind: 'next',
      chain: { step: 'pick_call_thrower', scorer: 'g3', scorerTeam: 'green' },
    });
  });

  it('commits callahan when an opposing-team thrower is tapped', () => {
    const chain: ChainState = { step: 'pick_call_thrower', scorer: 'g3', scorerTeam: 'green' };
    const out = advance(chain, { kind: 'tile', pid: 'r2', team: 'red' });
    expect(out).toEqual({
      kind: 'commit',
      payload: { kind: 'callahan', scorer: 'g3', scorerTeam: 'green', thrower: 'r2' },
      chain: { step: 'idle' },
    });
  });

  it('rejects thrower tap on the scoring team', () => {
    const chain: ChainState = { step: 'pick_call_thrower', scorer: 'g3', scorerTeam: 'green' };
    const out = advance(chain, { kind: 'tile', pid: 'g1', team: 'green' });
    expect(out).toEqual({ kind: 'invalid' });
  });

  it('rejects skip from pick_call_thrower (thrower is mandatory)', () => {
    const chain: ChainState = { step: 'pick_call_thrower', scorer: 'g3', scorerTeam: 'green' };
    const out = advance(chain, { kind: 'skip' });
    expect(out).toEqual({ kind: 'invalid' });
  });

  it('back from pick_call_thrower rewinds to pick_call_scorer', () => {
    const chain: ChainState = { step: 'pick_call_thrower', scorer: 'g3', scorerTeam: 'green' };
    const out = advance(chain, { kind: 'back' });
    expect(out).toEqual({ kind: 'next', chain: { step: 'pick_call_scorer' } });
  });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `npm test -- lib/__tests__/tracker-chain.test.ts`
Expected: FAIL — 5 Cal-flow assertions fail.

- [ ] **Step 3: Extend reducer**

In `lib/tracker-chain.ts`, extend the `tile` and `back` branches:

Inside the `if (input.kind === 'tile')` block, add (before the closing `}`):

```ts
    if (chain.step === 'pick_call_scorer') {
      return {
        kind: 'next',
        chain: { step: 'pick_call_thrower', scorer: input.pid, scorerTeam: input.team },
      };
    }
    if (chain.step === 'pick_call_thrower') {
      if (input.team === chain.scorerTeam) return { kind: 'invalid' };
      return {
        kind: 'commit',
        payload: { kind: 'callahan', scorer: chain.scorer, scorerTeam: chain.scorerTeam, thrower: input.pid },
        chain: { step: 'idle' },
      };
    }
```

Inside the `if (input.kind === 'back')` block, add (before the closing `return { kind: 'invalid' };`):

```ts
    if (chain.step === 'pick_call_thrower') {
      return { kind: 'next', chain: { step: 'pick_call_scorer' } };
    }
```

- [ ] **Step 4: Run to verify pass**

Run: `npm test -- lib/__tests__/tracker-chain.test.ts`
Expected: PASS — 15 tests.

- [ ] **Step 5: Commit**

```bash
git add lib/tracker-chain.ts lib/__tests__/tracker-chain.test.ts
git -c commit.gpgsign=false commit -m "feat(tracker): chain reducer — Cal flow (scorer + opposing thrower)"
```

---

## Task 5 — Chain reducer: TA flow

**Files:**
- Modify: `lib/tracker-chain.ts`
- Modify: `lib/__tests__/tracker-chain.test.ts`

- [ ] **Step 1: Append failing tests**

Append to `lib/__tests__/tracker-chain.test.ts`:

```ts
describe('TA flow', () => {
  it('arms TA then picks a thrower (red)', () => {
    const out = advance({ step: 'pick_thrower' }, { kind: 'tile', pid: 'r4', team: 'red' });
    expect(out).toEqual({
      kind: 'next',
      chain: { step: 'pick_block', thrower: 'r4', throwerTeam: 'red' },
    });
  });

  it('commits turnover with block credit (opposing tile)', () => {
    const chain: ChainState = { step: 'pick_block', thrower: 'r4', throwerTeam: 'red' };
    const out = advance(chain, { kind: 'tile', pid: 'g2', team: 'green' });
    expect(out).toEqual({
      kind: 'commit',
      payload: { kind: 'turnover', thrower: 'r4', throwerTeam: 'red', defender: 'g2' },
      chain: { step: 'idle' },
    });
  });

  it('rejects block tap from the thrower’s own team', () => {
    const chain: ChainState = { step: 'pick_block', thrower: 'r4', throwerTeam: 'red' };
    const out = advance(chain, { kind: 'tile', pid: 'r1', team: 'red' });
    expect(out).toEqual({ kind: 'invalid' });
  });

  it('commits turnover with no defender on skip', () => {
    const chain: ChainState = { step: 'pick_block', thrower: 'r4', throwerTeam: 'red' };
    const out = advance(chain, { kind: 'skip' });
    expect(out).toEqual({
      kind: 'commit',
      payload: { kind: 'turnover', thrower: 'r4', throwerTeam: 'red', defender: null },
      chain: { step: 'idle' },
    });
  });

  it('back from pick_block rewinds to pick_thrower', () => {
    const chain: ChainState = { step: 'pick_block', thrower: 'r4', throwerTeam: 'red' };
    const out = advance(chain, { kind: 'back' });
    expect(out).toEqual({ kind: 'next', chain: { step: 'pick_thrower' } });
  });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `npm test -- lib/__tests__/tracker-chain.test.ts`
Expected: FAIL — 5 TA-flow assertions fail.

- [ ] **Step 3: Extend reducer**

In `lib/tracker-chain.ts`:

Inside `if (input.kind === 'tile')`, add:

```ts
    if (chain.step === 'pick_thrower') {
      return {
        kind: 'next',
        chain: { step: 'pick_block', thrower: input.pid, throwerTeam: input.team },
      };
    }
    if (chain.step === 'pick_block') {
      if (input.team === chain.throwerTeam) return { kind: 'invalid' };
      return {
        kind: 'commit',
        payload: { kind: 'turnover', thrower: chain.thrower, throwerTeam: chain.throwerTeam, defender: input.pid },
        chain: { step: 'idle' },
      };
    }
```

Inside `if (input.kind === 'skip')`, add (before the trailing `return { kind: 'invalid' };`):

```ts
    if (chain.step === 'pick_block') {
      return {
        kind: 'commit',
        payload: { kind: 'turnover', thrower: chain.thrower, throwerTeam: chain.throwerTeam, defender: null },
        chain: { step: 'idle' },
      };
    }
```

Inside `if (input.kind === 'back')`, add:

```ts
    if (chain.step === 'pick_block') {
      return { kind: 'next', chain: { step: 'pick_thrower' } };
    }
```

- [ ] **Step 4: Run to verify pass**

Run: `npm test -- lib/__tests__/tracker-chain.test.ts`
Expected: PASS — 20 tests.

- [ ] **Step 5: Commit**

```bash
git add lib/tracker-chain.ts lib/__tests__/tracker-chain.test.ts
git -c commit.gpgsign=false commit -m "feat(tracker): chain reducer — TA flow (thrower + optional block)"
```

---

## Task 6 — Chain reducer: DR / ST solo

**Files:**
- Modify: `lib/tracker-chain.ts`
- Modify: `lib/__tests__/tracker-chain.test.ts`

- [ ] **Step 1: Append failing tests**

```ts
describe('DR / ST solo flow', () => {
  it('arms DR then commits on tile tap', () => {
    const armed = advance({ step: 'idle' }, { kind: 'arm', action: 'dr' });
    expect(armed).toEqual({ kind: 'next', chain: { step: 'pick_solo', action: 'dr' } });

    const out = advance({ step: 'pick_solo', action: 'dr' }, { kind: 'tile', pid: 'g1', team: 'green' });
    expect(out).toEqual({
      kind: 'commit',
      payload: { kind: 'solo', action: 'dr', pid: 'g1' },
      chain: { step: 'idle' },
    });
  });

  it('arms ST then commits on tile tap', () => {
    const out = advance({ step: 'pick_solo', action: 'st' }, { kind: 'tile', pid: 'r3', team: 'red' });
    expect(out).toEqual({
      kind: 'commit',
      payload: { kind: 'solo', action: 'st', pid: 'r3' },
      chain: { step: 'idle' },
    });
  });

  it('rejects skip from pick_solo', () => {
    const out = advance({ step: 'pick_solo', action: 'dr' }, { kind: 'skip' });
    expect(out).toEqual({ kind: 'invalid' });
  });

  it('back from pick_solo returns to idle (no prior step to rewind to)', () => {
    const out = advance({ step: 'pick_solo', action: 'dr' }, { kind: 'back' });
    expect(out).toEqual({ kind: 'next', chain: { step: 'idle' } });
  });

  it('back from pick_scorer (step 1 of SCORE) returns to idle', () => {
    const out = advance({ step: 'pick_scorer', action: 'score' }, { kind: 'back' });
    expect(out).toEqual({ kind: 'next', chain: { step: 'idle' } });
  });

  it('back from pick_call_scorer returns to idle', () => {
    const out = advance({ step: 'pick_call_scorer' }, { kind: 'back' });
    expect(out).toEqual({ kind: 'next', chain: { step: 'idle' } });
  });

  it('back from pick_thrower (step 1 of TA) returns to idle', () => {
    const out = advance({ step: 'pick_thrower' }, { kind: 'back' });
    expect(out).toEqual({ kind: 'next', chain: { step: 'idle' } });
  });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `npm test -- lib/__tests__/tracker-chain.test.ts`
Expected: FAIL — 4 solo-flow assertions fail.

- [ ] **Step 3: Extend reducer**

In `lib/tracker-chain.ts`:

Inside `if (input.kind === 'tile')`, add:

```ts
    if (chain.step === 'pick_solo') {
      return {
        kind: 'commit',
        payload: { kind: 'solo', action: chain.action, pid: input.pid },
        chain: { step: 'idle' },
      };
    }
```

Inside `if (input.kind === 'back')`, add:

```ts
    if (chain.step === 'pick_solo' || chain.step === 'pick_scorer' || chain.step === 'pick_call_scorer' || chain.step === 'pick_thrower') {
      return { kind: 'next', chain: { step: 'idle' } };
    }
```

- [ ] **Step 4: Run to verify pass**

Run: `npm test -- lib/__tests__/tracker-chain.test.ts`
Expected: PASS — 27 tests.

- [ ] **Step 5: Commit**

```bash
git add lib/tracker-chain.ts lib/__tests__/tracker-chain.test.ts
git -c commit.gpgsign=false commit -m "feat(tracker): chain reducer — DR/ST solo + step-1 back"
```

---

## Task 7 — Payload → StampEvent mapper

**Files:**
- Modify: `lib/tracker-chain.ts`
- Modify: `lib/__tests__/tracker-chain.test.ts`

- [ ] **Step 1: Append failing tests**

```ts
import { payloadToStamps } from '@/lib/tracker-chain';

describe('payloadToStamps', () => {
  it('goal with assist → [g, a]', () => {
    expect(payloadToStamps({ kind: 'goal', scorer: 'p1', scorerTeam: 'green', assist: 'p2' }))
      .toEqual([{ pid: 'p1', key: 'g' }, { pid: 'p2', key: 'a' }]);
  });

  it('goal without assist → [g]', () => {
    expect(payloadToStamps({ kind: 'goal', scorer: 'p1', scorerTeam: 'green', assist: null }))
      .toEqual([{ pid: 'p1', key: 'g' }]);
  });

  it('callahan → [g, c, ta]', () => {
    expect(payloadToStamps({ kind: 'callahan', scorer: 'p1', scorerTeam: 'green', thrower: 'p9' }))
      .toEqual([
        { pid: 'p1', key: 'g' },
        { pid: 'p1', key: 'c' },
        { pid: 'p9', key: 'ta' },
      ]);
  });

  it('turnover with defender → [ta, b]', () => {
    expect(payloadToStamps({ kind: 'turnover', thrower: 'p1', throwerTeam: 'green', defender: 'p9' }))
      .toEqual([{ pid: 'p1', key: 'ta' }, { pid: 'p9', key: 'b' }]);
  });

  it('turnover without defender → [ta]', () => {
    expect(payloadToStamps({ kind: 'turnover', thrower: 'p1', throwerTeam: 'green', defender: null }))
      .toEqual([{ pid: 'p1', key: 'ta' }]);
  });

  it('solo DR → [d]', () => {
    expect(payloadToStamps({ kind: 'solo', action: 'dr', pid: 'p1' }))
      .toEqual([{ pid: 'p1', key: 'd' }]);
  });

  it('solo ST → [stl]', () => {
    expect(payloadToStamps({ kind: 'solo', action: 'st', pid: 'p1' }))
      .toEqual([{ pid: 'p1', key: 'stl' }]);
  });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `npm test -- lib/__tests__/tracker-chain.test.ts`
Expected: FAIL — `payloadToStamps` not exported.

- [ ] **Step 3: Implement mapper**

Add to bottom of `lib/tracker-chain.ts`:

```ts
import type { StampEvent } from '@/lib/tracker-stamps';

export function payloadToStamps(payload: CommitPayload): StampEvent[] {
  switch (payload.kind) {
    case 'goal': {
      const stamps: StampEvent[] = [{ pid: payload.scorer, key: 'g' }];
      if (payload.assist) stamps.push({ pid: payload.assist, key: 'a' });
      return stamps;
    }
    case 'callahan':
      return [
        { pid: payload.scorer, key: 'g' },
        { pid: payload.scorer, key: 'c' },
        { pid: payload.thrower, key: 'ta' },
      ];
    case 'turnover': {
      const stamps: StampEvent[] = [{ pid: payload.thrower, key: 'ta' }];
      if (payload.defender) stamps.push({ pid: payload.defender, key: 'b' });
      return stamps;
    }
    case 'solo':
      return [{ pid: payload.pid, key: payload.action === 'dr' ? 'd' : 'stl' }];
  }
}
```

- [ ] **Step 4: Run to verify pass**

Run: `npm test -- lib/__tests__/tracker-chain.test.ts`
Expected: PASS — 34 tests.

- [ ] **Step 5: Commit**

```bash
git add lib/tracker-chain.ts lib/__tests__/tracker-chain.test.ts
git -c commit.gpgsign=false commit -m "feat(tracker): chain reducer — payload-to-stamps mapper"
```

---

## Task 8 — ActionBar component

**Files:**
- Create: `components/tracker/ActionBar.tsx`
- Test: `components/tracker/__tests__/ActionBar.test.tsx`

- [ ] **Step 1: Write the failing test**

```tsx
// components/tracker/__tests__/ActionBar.test.tsx
// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ActionBar } from '@/components/tracker/ActionBar';

afterEach(cleanup);

describe('ActionBar', () => {
  it('renders 5 buttons in the canonical order', () => {
    render(<ActionBar armed={null} onAction={() => {}} />);
    const labels = screen.getAllByRole('button').map(b => b.textContent);
    expect(labels).toEqual(['SCORE', 'TA', 'DR', 'ST', 'Cal']);
  });

  it('marks the armed button with data-armed=true and the rest dim', () => {
    render(<ActionBar armed="score" onAction={() => {}} />);
    const score = screen.getByRole('button', { name: 'SCORE' });
    const ta    = screen.getByRole('button', { name: 'TA' });
    expect(score).toHaveAttribute('data-armed', 'true');
    expect(ta).toHaveAttribute('data-armed', 'false');
  });

  it('fires onAction with the correct action key', async () => {
    const onAction = vi.fn();
    const user = userEvent.setup();
    render(<ActionBar armed={null} onAction={onAction} />);
    await user.click(screen.getByRole('button', { name: 'Cal' }));
    expect(onAction).toHaveBeenCalledWith('cal');
  });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `npm test -- components/tracker/__tests__/ActionBar.test.tsx`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement the component**

```tsx
// components/tracker/ActionBar.tsx
'use client';

import type { ChainAction } from '@/lib/tracker-chain';

const ACTIONS: Array<{ key: ChainAction; label: string }> = [
  { key: 'score', label: 'SCORE' },
  { key: 'ta',    label: 'TA' },
  { key: 'dr',    label: 'DR' },
  { key: 'st',    label: 'ST' },
  { key: 'cal',   label: 'Cal' },
];

type Props = {
  armed: ChainAction | null;
  onAction: (action: ChainAction) => void;
};

export function ActionBar({ armed, onAction }: Props) {
  return (
    <div className="flex gap-1.5 rounded-xl border-2 border-ink-900 bg-ink-900 p-1.5 shadow-[0_2px_0_var(--color-ink-900)]">
      {ACTIONS.map(({ key, label }) => {
        const isArmed = armed === key;
        const isDimmed = armed !== null && !isArmed;
        return (
          <button
            key={key}
            type="button"
            data-armed={isArmed}
            onClick={() => onAction(key)}
            className={`flex-1 rounded-lg border-2 border-white px-2 py-3 font-sans text-[12px] font-black uppercase transition-opacity ${
              isArmed ? 'bg-yellow-500 text-ink-900' : 'bg-white text-ink-900'
            } ${isDimmed ? 'opacity-30' : 'opacity-100'}`}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}
```

- [ ] **Step 4: Run to verify pass**

Run: `npm test -- components/tracker/__tests__/ActionBar.test.tsx`
Expected: PASS — 3 tests.

- [ ] **Step 5: Commit**

```bash
git add components/tracker/ActionBar.tsx components/tracker/__tests__/ActionBar.test.tsx
git -c commit.gpgsign=false commit -m "feat(tracker): ActionBar — 5-button strip with armed/dim states"
```

---

## Task 9 — TileGrid component (variants + long-press + sub-in badge)

**Files:**
- Create: `components/tracker/TileGrid.tsx`
- Test: `components/tracker/__tests__/TileGrid.test.tsx`

- [ ] **Step 1: Write the failing test**

```tsx
// components/tracker/__tests__/TileGrid.test.tsx
// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TileGrid } from '@/components/tracker/TileGrid';

afterEach(cleanup);

const roster = [
  { player_id: 'p1', name: 'Tuất' },
  { player_id: 'p2', name: 'Billy' },
  { player_id: 'p3', name: 'Khôi' },
];

describe('TileGrid', () => {
  it('renders tiles in the order of the line prop (no internal sort)', () => {
    render(
      <TileGrid
        team="green"
        line={['p1', 'p2', 'p3']}
        roster={roster}
        selected={null}
        dim={false}
        subbedIn={new Set()}
        showSkip={false}
        onTap={() => {}}
        onLongPress={() => {}}
      />,
    );
    const labels = screen.getAllByTestId('tile-name').map(el => el.textContent);
    expect(labels).toEqual(['Tuất', 'Billy', 'Khôi']);
  });

  it('marks the selected pid', () => {
    render(
      <TileGrid
        team="green"
        line={['p1', 'p2']}
        roster={roster}
        selected="p2"
        dim={false}
        subbedIn={new Set()}
        showSkip={false}
        onTap={() => {}}
        onLongPress={() => {}}
      />,
    );
    const billy = screen.getByRole('button', { name: /Billy/ });
    expect(billy).toHaveAttribute('data-selected', 'true');
  });

  it('renders sub-in badge for pids in subbedIn set', () => {
    render(
      <TileGrid
        team="green"
        line={['p1', 'p2']}
        roster={roster}
        selected={null}
        dim={false}
        subbedIn={new Set(['p2'])}
        showSkip={false}
        onTap={() => {}}
        onLongPress={() => {}}
      />,
    );
    expect(screen.getByTestId('subbed-in-p2')).toBeInTheDocument();
    expect(screen.queryByTestId('subbed-in-p1')).not.toBeInTheDocument();
  });

  it('renders SKIP tile when showSkip=true', () => {
    render(
      <TileGrid
        team="green"
        line={['p1']}
        roster={roster}
        selected={null}
        dim={false}
        subbedIn={new Set()}
        showSkip
        skipLabel="SKIP (no A)"
        onTap={() => {}}
        onSkip={() => {}}
        onLongPress={() => {}}
      />,
    );
    expect(screen.getByRole('button', { name: 'SKIP (no A)' })).toBeInTheDocument();
  });

  it('fires onTap when a tile is clicked', async () => {
    const onTap = vi.fn();
    const user = userEvent.setup();
    render(
      <TileGrid
        team="green"
        line={['p1']}
        roster={roster}
        selected={null}
        dim={false}
        subbedIn={new Set()}
        showSkip={false}
        onTap={onTap}
        onLongPress={() => {}}
      />,
    );
    await user.click(screen.getByRole('button', { name: /Tuất/ }));
    expect(onTap).toHaveBeenCalledWith('p1');
  });

  it('fires onLongPress when a tile receives a >= 500ms pointer hold', () => {
    vi.useFakeTimers();
    const onLongPress = vi.fn();
    render(
      <TileGrid
        team="green"
        line={['p1']}
        roster={roster}
        selected={null}
        dim={false}
        subbedIn={new Set()}
        showSkip={false}
        onTap={() => {}}
        onLongPress={onLongPress}
      />,
    );
    const btn = screen.getByRole('button', { name: /Tuất/ });
    fireEvent.pointerDown(btn);
    vi.advanceTimersByTime(550);
    fireEvent.pointerUp(btn);
    expect(onLongPress).toHaveBeenCalledWith('p1');
    vi.useRealTimers();
  });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `npm test -- components/tracker/__tests__/TileGrid.test.tsx`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement the component**

```tsx
// components/tracker/TileGrid.tsx
'use client';

import { useRef } from 'react';

type Player = { player_id: string; name: string };

type Props = {
  team: 'green' | 'red';
  line: string[];
  roster: readonly Player[];
  selected: string | null;
  dim: boolean;
  subbedIn: ReadonlySet<string>;
  showSkip: boolean;
  skipLabel?: string;
  onTap: (pid: string) => void;
  onLongPress: (pid: string) => void;
  onSkip?: () => void;
};

const LONG_PRESS_MS = 500;

export function TileGrid({
  team, line, roster, selected, dim, subbedIn,
  showSkip, skipLabel, onTap, onLongPress, onSkip,
}: Props) {
  const longPressTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const longPressFired = useRef<Set<string>>(new Set());

  const startPress = (pid: string) => {
    longPressFired.current.delete(pid);
    const t = setTimeout(() => {
      longPressFired.current.add(pid);
      onLongPress(pid);
    }, LONG_PRESS_MS);
    longPressTimers.current.set(pid, t);
  };

  const cancelPress = (pid: string) => {
    const t = longPressTimers.current.get(pid);
    if (t) clearTimeout(t);
    longPressTimers.current.delete(pid);
  };

  const handleClick = (pid: string) => {
    if (longPressFired.current.has(pid)) {
      longPressFired.current.delete(pid);
      return;
    }
    onTap(pid);
  };

  const palette = team === 'green'
    ? { border: 'border-green-700', bg: 'bg-green-100', text: 'text-green-700' }
    : { border: 'border-red-500',   bg: 'bg-red-100',   text: 'text-red-500' };

  return (
    <div className="grid grid-cols-3 gap-2">
      {line.map(pid => {
        const name = roster.find(r => r.player_id === pid)?.name ?? pid;
        const isSelected = selected === pid;
        const isSubIn = subbedIn.has(pid);
        return (
          <button
            key={pid}
            type="button"
            data-selected={isSelected}
            data-dim={dim}
            onPointerDown={() => startPress(pid)}
            onPointerUp={() => cancelPress(pid)}
            onPointerLeave={() => cancelPress(pid)}
            onClick={() => handleClick(pid)}
            className={`relative rounded-full border-2 px-3 py-3 font-sans text-[12px] font-extrabold ${
              isSelected
                ? 'border-ink-900 bg-ink-900 text-white'
                : `${palette.border} ${palette.bg} ${palette.text}`
            } ${dim ? 'opacity-25' : 'opacity-100'}`}
          >
            <span data-testid="tile-name">{name}</span>
            {isSubIn && (
              <span
                data-testid={`subbed-in-${pid}`}
                aria-label="subbed in"
                className="absolute -top-1.5 -right-1.5 inline-flex h-4 w-4 items-center justify-center rounded-full bg-ink-900 text-[9px] font-black text-white"
              >
                ↔
              </span>
            )}
          </button>
        );
      })}
      {showSkip && (
        <button
          type="button"
          onClick={onSkip}
          className="rounded-full border-2 border-dashed border-ink-900 bg-white px-3 py-3 font-sans text-[12px] font-extrabold text-ink-900"
        >
          {skipLabel ?? 'SKIP'}
        </button>
      )}
    </div>
  );
}
```

- [ ] **Step 4: Run to verify pass**

Run: `npm test -- components/tracker/__tests__/TileGrid.test.tsx`
Expected: PASS — 6 tests.

- [ ] **Step 5: Commit**

```bash
git add components/tracker/TileGrid.tsx components/tracker/__tests__/TileGrid.test.tsx
git -c commit.gpgsign=false commit -m "feat(tracker): TileGrid — pill grid with selected/dim/sub-in/long-press"
```

---

## Task 10 — ChainSubtitle component

**Files:**
- Create: `components/tracker/ChainSubtitle.tsx`

- [ ] **Step 1: Implement the component (trivial — single line text driven by chain state)**

```tsx
// components/tracker/ChainSubtitle.tsx
'use client';

import type { ChainState } from '@/lib/tracker-chain';

type Player = { player_id: string; name: string };

export function ChainSubtitle({ chain, roster }: { chain: ChainState; roster: readonly Player[] }) {
  const nameOf = (pid: string) => roster.find(r => r.player_id === pid)?.name ?? pid;

  let text = '';
  switch (chain.step) {
    case 'idle':              text = ''; break;
    case 'pick_scorer':       text = 'SCORE → ai ghi bàn?'; break;
    case 'pick_assist':       text = `${nameOf(chain.scorer)} ✓ · ai chuyền cuối?`; break;
    case 'pick_call_scorer':  text = 'CAL → ai chặn & ghi?'; break;
    case 'pick_call_thrower': text = `${nameOf(chain.scorer)} ✓ CAL · ai mất đĩa?`; break;
    case 'pick_thrower':      text = 'TA → ai mất đĩa?'; break;
    case 'pick_block':        text = `${nameOf(chain.thrower)} ✓ TA · ai chặn được?`; break;
    case 'pick_solo':         text = chain.action === 'dr' ? 'DROP → ai làm rớt?' : 'STEAL → ai cướp?'; break;
  }

  if (!text) return null;
  return (
    <div className="rounded-lg border-2 border-ink-900 bg-yellow-500 px-3 py-2 text-center font-sans text-[12px] font-extrabold uppercase tracking-wider text-ink-900 shadow-[0_2px_0_var(--color-ink-900)]">
      {text}
    </div>
  );
}
```

- [ ] **Step 2: Smoke-check via lint + typecheck**

Run: `npx tsc --noEmit && npm run lint`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add components/tracker/ChainSubtitle.tsx
git -c commit.gpgsign=false commit -m "feat(tracker): ChainSubtitle — guidance text per chain step"
```

---

## Task 11 — SubPicker component

**Files:**
- Create: `components/tracker/SubPicker.tsx`

- [ ] **Step 1: Implement the component**

```tsx
// components/tracker/SubPicker.tsx
'use client';

import { sortByName } from '@/lib/tracker-line-order';

type Player = { player_id: string; name: string; team: 'green' | 'red' };

type Props = {
  team: 'green' | 'red';
  outgoingPid: string;
  roster: readonly Player[];
  currentLine: readonly string[];
  onPick: (incomingPid: string) => void;
  onCancel: () => void;
};

export function SubPicker({ team, outgoingPid, roster, currentLine, onPick, onCancel }: Props) {
  const teamPool = roster.filter(r => r.team === team).filter(r => !currentLine.includes(r.player_id));
  const sortedIds = sortByName(teamPool.map(p => p.player_id), teamPool);
  const outgoingName = roster.find(r => r.player_id === outgoingPid)?.name ?? outgoingPid;

  return (
    <div className="flex flex-col gap-3">
      <h3 className="font-sans text-[12px] font-extrabold uppercase tracking-wider text-ink-500">
        Thay {outgoingName} · chọn người vào
      </h3>
      <div className="grid grid-cols-3 gap-2">
        {sortedIds.map(pid => {
          const name = teamPool.find(p => p.player_id === pid)?.name ?? pid;
          return (
            <button
              key={pid}
              type="button"
              onClick={() => onPick(pid)}
              className="rounded-full border-2 border-ink-900 bg-white px-3 py-3 font-sans text-[12px] font-extrabold text-ink-900 shadow-[0_2px_0_var(--color-ink-900)]"
            >
              {name}
            </button>
          );
        })}
      </div>
      <button
        type="button"
        onClick={onCancel}
        className="rounded-lg border-2 border-ink-900 bg-white px-3 py-2 font-sans text-[12px] font-extrabold uppercase tracking-wider text-ink-900"
      >
        Huỷ
      </button>
    </div>
  );
}
```

- [ ] **Step 2: Smoke-check via lint + typecheck**

Run: `npx tsc --noEmit && npm run lint`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add components/tracker/SubPicker.tsx
git -c commit.gpgsign=false commit -m "feat(tracker): SubPicker — bench picker for mid-point sub"
```

---

## Task 12 — CommitToast component (3s auto-dismiss + Undo)

**Files:**
- Create: `components/tracker/CommitToast.tsx`
- Test: `components/tracker/__tests__/CommitToast.test.tsx`

- [ ] **Step 1: Write the failing test**

```tsx
// components/tracker/__tests__/CommitToast.test.tsx
// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CommitToast } from '@/components/tracker/CommitToast';

afterEach(cleanup);

describe('CommitToast', () => {
  it('renders the toast body', () => {
    render(<CommitToast tone="ta" body="✓ TA · Sáu · B: Quang" onUndo={() => {}} onDismiss={() => {}} />);
    expect(screen.getByText('✓ TA · Sáu · B: Quang')).toBeInTheDocument();
  });

  it('auto-dismisses after 3 seconds', () => {
    vi.useFakeTimers();
    const onDismiss = vi.fn();
    render(<CommitToast tone="dr" body="✓ DR · Billy" onUndo={() => {}} onDismiss={onDismiss} />);
    expect(onDismiss).not.toHaveBeenCalled();
    vi.advanceTimersByTime(3000);
    expect(onDismiss).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it('fires onUndo when Undo button clicked', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const onUndo = vi.fn();
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<CommitToast tone="st" body="✓ ST · Khôi" onUndo={onUndo} onDismiss={() => {}} />);
    await user.click(screen.getByRole('button', { name: /Undo/ }));
    expect(onUndo).toHaveBeenCalled();
    vi.useRealTimers();
  });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `npm test -- components/tracker/__tests__/CommitToast.test.tsx`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement the component**

```tsx
// components/tracker/CommitToast.tsx
'use client';

import { useEffect } from 'react';

type Tone = 'ta' | 'dr' | 'st';

type Props = {
  tone: Tone;
  body: string;
  onUndo: () => void;
  onDismiss: () => void;
  durationMs?: number;
};

const TONE_BG: Record<Tone, string> = {
  ta: 'bg-red-500',
  dr: 'bg-ink-700',
  st: 'bg-ink-700',
};

export function CommitToast({ tone, body, onUndo, onDismiss, durationMs = 3000 }: Props) {
  useEffect(() => {
    const t = setTimeout(onDismiss, durationMs);
    return () => clearTimeout(t);
  }, [onDismiss, durationMs]);

  return (
    <div
      role="status"
      className={`flex items-center justify-between gap-3 rounded-xl border-2 border-ink-900 px-3 py-2 text-white shadow-[0_2px_0_var(--color-ink-900)] ${TONE_BG[tone]}`}
    >
      <span className="font-sans text-[12px] font-extrabold">{body}</span>
      <button
        type="button"
        onClick={onUndo}
        className="rounded-lg border-2 border-white bg-white px-3 py-1 font-sans text-[11px] font-extrabold uppercase tracking-wider text-ink-900"
      >
        ↶ Undo
      </button>
    </div>
  );
}
```

- [ ] **Step 4: Run to verify pass**

Run: `npm test -- components/tracker/__tests__/CommitToast.test.tsx`
Expected: PASS — 3 tests.

- [ ] **Step 5: Commit**

```bash
git add components/tracker/CommitToast.tsx components/tracker/__tests__/CommitToast.test.tsx
git -c commit.gpgsign=false commit -m "feat(tracker): CommitToast — 3s auto-dismiss + Undo"
```

---

## Task 13 — ActivePoint composition

**Files:**
- Create: `app/admin/tran-dau/[matchId]/track/ActivePoint.tsx`
- Test: `app/admin/tran-dau/[matchId]/track/__tests__/ActivePoint.test.tsx`

This task wires the chain reducer to the leaf components. The ActivePoint owns:
- `chain: ChainState` (via reducer)
- `subPicker: { pid, team } | null`
- `subbedInGreen: Set<string>`, `subbedInRed: Set<string>`
- `toast: { tone, body, undo } | null`
- It accepts the existing `ActivePoint` props (line, participants, tallies, eventStack) and calls back to the parent on commit.

- [ ] **Step 1: Write the failing integration tests**

```tsx
// app/admin/tran-dau/[matchId]/track/__tests__/ActivePoint.test.tsx
// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, cleanup, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ActivePoint from '../ActivePoint';

afterEach(cleanup);

const roster = [
  { player_id: 'g1', name: 'Billy',  team: 'green' as const },
  { player_id: 'g2', name: 'Giang',  team: 'green' as const },
  { player_id: 'g3', name: 'Khôi',   team: 'green' as const },
  { player_id: 'g4', name: 'Quang',  team: 'green' as const },
  { player_id: 'g5', name: 'Sơn',    team: 'green' as const },
  { player_id: 'r1', name: 'Bảy',    team: 'red'   as const },
  { player_id: 'r2', name: 'Chín',   team: 'red'   as const },
  { player_id: 'r3', name: 'Gầu',    team: 'red'   as const },
  { player_id: 'r4', name: 'Sáu',    team: 'red'   as const },
  { player_id: 'r5', name: 'Tái',    team: 'red'   as const },
];

function renderActivePoint(overrides: Partial<React.ComponentProps<typeof ActivePoint>> = {}) {
  const onCommit = vi.fn();
  const onStampOnly = vi.fn();
  const onSub = vi.fn();
  render(
    <ActivePoint
      pointNumber={1}
      greenScore={0}
      redScore={0}
      lineGreen={['g1', 'g2', 'g3', 'g4', 'g5']}
      lineRed={['r1', 'r2', 'r3', 'r4', 'r5']}
      participantsGreen={['g1', 'g2', 'g3', 'g4', 'g5']}
      participantsRed={['r1', 'r2', 'r3', 'r4', 'r5']}
      tallies={{}}
      eventStack={[]}
      roster={roster}
      onCommit={onCommit}
      onStampOnly={onStampOnly}
      onSub={onSub}
      {...overrides}
    />,
  );
  return { onCommit, onStampOnly, onSub };
}

describe('ActivePoint — SCORE flow', () => {
  it('SCORE → scorer → assist commits a goal payload', async () => {
    const user = userEvent.setup();
    const { onCommit } = renderActivePoint();

    await user.click(screen.getByRole('button', { name: 'SCORE' }));
    await user.click(screen.getByRole('button', { name: /Giang/ }));
    await user.click(screen.getByRole('button', { name: /Khôi/ }));

    expect(onCommit).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'goal', scorer: 'g2', scorerTeam: 'green', assist: 'g3' }),
    );
  });

  it('SCORE → scorer → SKIP commits a goal with no assist', async () => {
    const user = userEvent.setup();
    const { onCommit } = renderActivePoint();

    await user.click(screen.getByRole('button', { name: 'SCORE' }));
    await user.click(screen.getByRole('button', { name: /Giang/ }));
    await user.click(screen.getByRole('button', { name: /SKIP/ }));

    expect(onCommit).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'goal', scorer: 'g2', scorerTeam: 'green', assist: null }),
    );
  });
});

describe('ActivePoint — TA flow', () => {
  it('TA → thrower → defender fires onStampOnly with turnover payload', async () => {
    const user = userEvent.setup();
    const { onStampOnly } = renderActivePoint();

    await user.click(screen.getByRole('button', { name: 'TA' }));
    await user.click(screen.getByRole('button', { name: /Sáu/ }));
    await user.click(screen.getByRole('button', { name: /Billy/ }));

    expect(onStampOnly).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'turnover', thrower: 'r4', throwerTeam: 'red', defender: 'g1' }),
    );
  });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `npm test -- app/admin/tran-dau/\\[matchId\\]/track/__tests__/ActivePoint.test.tsx`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement ActivePoint**

```tsx
// app/admin/tran-dau/[matchId]/track/ActivePoint.tsx
'use client';

import { useMemo, useReducer, useState } from 'react';
import { ActionBar } from '@/components/tracker/ActionBar';
import { TileGrid } from '@/components/tracker/TileGrid';
import { ChainSubtitle } from '@/components/tracker/ChainSubtitle';
import { SubPicker } from '@/components/tracker/SubPicker';
import { CommitToast } from '@/components/tracker/CommitToast';
import { sortByName, swapAtSlot } from '@/lib/tracker-line-order';
import {
  advance,
  initialChain,
  payloadToStamps,
  type ChainAction,
  type ChainState,
  type ChainInput,
  type CommitPayload,
  type Team,
} from '@/lib/tracker-chain';
import type { Tally } from '@/lib/tracker-stamps';

type RosterEntry = { player_id: string; name: string; team: Team };

type ToastState = { tone: 'ta' | 'dr' | 'st'; body: string; undo: () => void } | null;

type Props = {
  pointNumber: number;
  greenScore: number;
  redScore: number;
  lineGreen: string[];
  lineRed: string[];
  participantsGreen: string[];
  participantsRed: string[];
  tallies: Record<string, Tally>;
  roster: readonly RosterEntry[];
  /** Called for SCORE / Cal payloads — parent commits the point and moves to REVIEW_POINT. */
  onCommit: (payload: CommitPayload) => void;
  /** Called for TA / DR / ST payloads — parent stamps the active point's tallies but does NOT close the point.
   *  Parent calls back via the `registerUndo` callback so the toast can revert the stamp set. */
  onStampOnly: (payload: CommitPayload, registerUndo: (undo: () => void) => void) => void;
  /** Called when the user swaps a player mid-point. */
  onSub: (team: Team, outgoing: string, incoming: string) => void;
};

export default function ActivePoint(props: Props) {
  const [chain, dispatch] = useReducer(chainReducer, undefined, initialChain);
  const [subPicker, setSubPicker] = useState<{ pid: string; team: Team } | null>(null);
  const [subbedInGreen, setSubbedInGreen] = useState<Set<string>>(new Set());
  const [subbedInRed, setSubbedInRed] = useState<Set<string>>(new Set());
  const [toast, setToast] = useState<ToastState>(null);

  const armedAction: ChainAction | null = useMemo(() => actionForChain(chain), [chain]);
  const greenPool = useMemo(() => props.roster.filter(r => r.team === 'green'), [props.roster]);
  const redPool   = useMemo(() => props.roster.filter(r => r.team === 'red'),   [props.roster]);

  const apply = (input: ChainInput) => {
    const out = advance(chain, input);
    if (out.kind === 'invalid') return;
    if (out.kind === 'next') {
      dispatch({ chain: out.chain });
      return;
    }
    // out.kind === 'commit'
    dispatch({ chain: out.chain });
    if (out.payload.kind === 'goal' || out.payload.kind === 'callahan') {
      props.onCommit(out.payload);
      return;
    }
    // ta / solo → stamp only, fire toast. Parent provides the actual undo via registerUndo.
    const tone: 'ta' | 'dr' | 'st' =
      out.payload.kind === 'turnover' ? 'ta'
      : out.payload.action === 'dr'   ? 'dr'
      : 'st';
    const body = describeStampPayload(out.payload, props.roster);
    let parentUndo: (() => void) | null = null;
    props.onStampOnly(out.payload, (undo) => { parentUndo = undo; });
    setToast({
      tone,
      body,
      undo: () => { parentUndo?.(); setToast(null); },
    });
  };

  const onActionTap = (action: ChainAction) => apply({ kind: 'arm', action });
  const onTileTap = (pid: string, team: Team) => apply({ kind: 'tile', pid, team });
  const onSkip = () => apply({ kind: 'skip' });
  const onBack = () => apply({ kind: 'back' });
  const onCancel = () => apply({ kind: 'cancel' });

  const onLongPress = (pid: string, team: Team) => {
    if (chain.step !== 'idle') return;
    setSubPicker({ pid, team });
  };

  const handleSubPick = (incoming: string) => {
    if (!subPicker) return;
    props.onSub(subPicker.team, subPicker.pid, incoming);
    if (subPicker.team === 'green') {
      const next = new Set(subbedInGreen); next.delete(subPicker.pid); next.add(incoming);
      setSubbedInGreen(next);
    } else {
      const next = new Set(subbedInRed); next.delete(subPicker.pid); next.add(incoming);
      setSubbedInRed(next);
    }
    setSubPicker(null);
  };

  // Selection / eligibility for each team based on chain.step
  const greenSelected = pickSelected(chain, 'green');
  const redSelected   = pickSelected(chain, 'red');
  const greenDim      = pickDim(chain, 'green');
  const redDim        = pickDim(chain, 'red');
  const showSkipGreen = pickShowSkip(chain, 'green');
  const showSkipRed   = pickShowSkip(chain, 'red');
  const skipLabel     = pickSkipLabel(chain);

  if (subPicker) {
    return (
      <div className="flex flex-col gap-3 px-4 py-5">
        <SubPicker
          team={subPicker.team}
          outgoingPid={subPicker.pid}
          roster={props.roster}
          currentLine={subPicker.team === 'green' ? props.lineGreen : props.lineRed}
          onPick={handleSubPick}
          onCancel={() => setSubPicker(null)}
        />
      </div>
    );
  }

  const greenLineSorted = props.lineGreen; // parent supplies in canonical order; mid-point subs preserve index
  const redLineSorted   = props.lineRed;

  return (
    <div className="flex flex-col gap-3 px-4 py-5">
      <ScoreHeader green={props.greenScore} red={props.redScore} pointNumber={props.pointNumber} />
      {toast && <CommitToast tone={toast.tone} body={toast.body} onUndo={toast.undo} onDismiss={() => setToast(null)} />}
      <ChainSubtitle chain={chain} roster={props.roster} />

      <div>
        <h4 className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-green-700 mb-1">TURTLE</h4>
        <TileGrid
          team="green"
          line={greenLineSorted}
          roster={greenPool}
          selected={greenSelected}
          dim={greenDim}
          subbedIn={subbedInGreen}
          showSkip={showSkipGreen}
          skipLabel={skipLabel}
          onTap={(pid) => onTileTap(pid, 'green')}
          onSkip={onSkip}
          onLongPress={(pid) => onLongPress(pid, 'green')}
        />
      </div>

      <ActionBar armed={armedAction} onAction={onActionTap} />

      <div>
        <h4 className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-red-500 mb-1">DRAGON</h4>
        <TileGrid
          team="red"
          line={redLineSorted}
          roster={redPool}
          selected={redSelected}
          dim={redDim}
          subbedIn={subbedInRed}
          showSkip={showSkipRed}
          skipLabel={skipLabel}
          onTap={(pid) => onTileTap(pid, 'red')}
          onSkip={onSkip}
          onLongPress={(pid) => onLongPress(pid, 'red')}
        />
      </div>

      {chain.step !== 'idle' && (
        <div className="flex gap-2">
          {canBack(chain) && (
            <button type="button" onClick={onBack} className="flex-1 rounded-lg border-2 border-ink-900 bg-white px-3 py-2 font-sans text-[12px] font-extrabold uppercase tracking-wider text-ink-900">↶ Back</button>
          )}
          <button type="button" onClick={onCancel} className="flex-1 rounded-lg border-2 border-ink-900 bg-white px-3 py-2 font-sans text-[12px] font-extrabold uppercase tracking-wider text-ink-900">✕ Huỷ</button>
        </div>
      )}
    </div>
  );
}

function chainReducer(_prev: ChainState, action: { chain: ChainState }): ChainState {
  return action.chain;
}

function actionForChain(chain: ChainState): ChainAction | null {
  switch (chain.step) {
    case 'idle': return null;
    case 'pick_scorer': return chain.action;
    case 'pick_assist': return 'score';
    case 'pick_call_scorer':
    case 'pick_call_thrower': return 'cal';
    case 'pick_thrower':
    case 'pick_block': return 'ta';
    case 'pick_solo': return chain.action;
  }
}

function pickSelected(chain: ChainState, team: Team): string | null {
  if (chain.step === 'pick_assist' && chain.scorerTeam === team) return chain.scorer;
  if (chain.step === 'pick_call_thrower' && chain.scorerTeam === team) return chain.scorer;
  if (chain.step === 'pick_block' && chain.throwerTeam === team) return chain.thrower;
  return null;
}

function pickDim(chain: ChainState, team: Team): boolean {
  if (chain.step === 'pick_assist') return chain.scorerTeam !== team;
  if (chain.step === 'pick_call_thrower') return chain.scorerTeam === team;
  if (chain.step === 'pick_block') return chain.throwerTeam === team;
  return false;
}

function pickShowSkip(chain: ChainState, team: Team): boolean {
  if (chain.step === 'pick_assist') return chain.scorerTeam === team;
  if (chain.step === 'pick_block') return chain.throwerTeam !== team;
  return false;
}

function pickSkipLabel(chain: ChainState): string | undefined {
  if (chain.step === 'pick_assist') return 'SKIP (no A)';
  if (chain.step === 'pick_block') return 'SKIP (no B)';
  return undefined;
}

function canBack(chain: ChainState): boolean {
  return chain.step === 'pick_assist'
      || chain.step === 'pick_call_thrower'
      || chain.step === 'pick_block';
}

function describeStampPayload(payload: CommitPayload, roster: readonly RosterEntry[]): string {
  const nameOf = (pid: string) => roster.find(r => r.player_id === pid)?.name ?? pid;
  if (payload.kind === 'turnover') {
    return payload.defender
      ? `✓ TA · ${nameOf(payload.thrower)} · B: ${nameOf(payload.defender)}`
      : `✓ TA · ${nameOf(payload.thrower)} (no B)`;
  }
  if (payload.kind === 'solo') {
    return payload.action === 'dr'
      ? `✓ DR · ${nameOf(payload.pid)}`
      : `✓ ST · ${nameOf(payload.pid)}`;
  }
  return '';
}

function ScoreHeader({ green, red, pointNumber }: { green: number; red: number; pointNumber: number }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between rounded-xl border-2 border-ink-900 bg-yellow-500 px-4 py-3 shadow-[0_2px_0_var(--color-ink-900)]">
        <span className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-900">TURTLE</span>
        <span className="font-num text-3xl font-black italic">{green} – {red}</span>
        <span className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-900">DRAGON</span>
      </div>
      <div className="font-sans text-[11px] font-extrabold uppercase tracking-wider text-ink-500 text-center">
        Điểm {pointNumber} · Đang diễn
      </div>
    </div>
  );
}

// Re-export reducer-shape used by parent on point reset.
export function resetSubbedIn() {
  return { green: new Set<string>(), red: new Set<string>() };
}
```

Helper: parent must reset the `subbedIn` sets when starting a new point — that's why `resetSubbedIn` is exported, even though this component manages its own state during a point. (Parent triggers re-mount by changing `pointNumber`, which resets `useState` defaults to empty sets — see Task 14.)

- [ ] **Step 4: Run to verify pass**

Run: `npm test -- app/admin/tran-dau/\\[matchId\\]/track/__tests__/ActivePoint.test.tsx`
Expected: PASS — 3 tests.

- [ ] **Step 5: Commit**

```bash
git add app/admin/tran-dau/\[matchId\]/track/ActivePoint.tsx app/admin/tran-dau/\[matchId\]/track/__tests__/ActivePoint.test.tsx
git -c commit.gpgsign=false commit -m "feat(tracker): ActivePoint — wires chain reducer + leaf components"
```

---

## Task 14 — Rewire `Tracker.tsx`

**Files:**
- Modify: `app/admin/tran-dau/[matchId]/track/Tracker.tsx`

Major surgery. The goals:
1. Delete the four `*_PROMPT` phases from the top-level `Phase` union.
2. Replace the entire ACTIVE_POINT render branch with `<ActivePoint ... />`.
3. Delete cooldown state (`cooldowns`, `setCooldown`, `isLocked`, `clearCooldown`, `COOLDOWN_MS`).
4. Refit `REVIEW_POINT` to render `<TileGrid>` (read-only, dim non-line players, mark stamped) instead of the old `PlayerRows`.
5. Keep `IDLE`, `LINE_SELECT`, and outbox plumbing intact.
6. New callbacks bridge ActivePoint → outbox:
   - `onCommit(payload)` — point closes, transition to `REVIEW_POINT`.
   - `onStampOnly(payload, undoCallback)` — apply stamps to `phase.tallies` + `eventStack`; outbox does **not** receive an op (point not committed yet); store `undoCallback` so toast Undo reverses the stamps.
   - `onSub(team, outgoing, incoming)` — apply `swapAtSlot` to the line; push `sub` entry to `eventStack`.

- [ ] **Step 1: Reduce the Phase union and the file size**

Open `app/admin/tran-dau/[matchId]/track/Tracker.tsx`. Replace the `Phase` union (lines ~40-55) with:

```ts
type Phase =
  | { kind: 'IDLE' }
  | { kind: 'LINE_SELECT'; green: string[]; red: string[] }
  | ActivePointPhase
  | {
      kind: 'REVIEW_POINT';
      committedPointNumber: number;
      scorerTeam: 'green' | 'red';
      activePointSnapshot: ActivePointPhase;
      pairedStamps: StampEvent[];
    };

type ActivePointPhase = {
  kind: 'ACTIVE_POINT';
  lineGreen: string[];
  lineRed: string[];
  participantsGreen: string[];
  participantsRed: string[];
  tallies: Record<string, Tally>;
  eventStack: TallyEvent[];
};
```

(Note: `ActivePointPhase` is the same shape as today's `ActivePoint` type, renamed to avoid colliding with the imported component. Delete the four prompt-phase variants in the same edit.)

- [ ] **Step 2: Strip cooldown state**

Delete the `cooldowns` ref, `COOLDOWN_MS`, `setCooldown`, `isLocked`, `clearCooldown` helpers and all their callers (search for `cooldowns.current`, `setCooldown(`, `isLocked(`, `clearCooldown(`).

In `takeField()`, remove the trailing `cooldowns.current.clear();` line.
In the `History` `onPopLast` callback in IDLE, remove the `cooldowns.current.clear();` line.
In `onUndo` inside REVIEW_POINT, remove `clearCooldown` calls.

- [ ] **Step 3: Replace ACTIVE_POINT render branch**

Replace the entire `if (phase.kind === 'ACTIVE_POINT') { ... }` block with:

```tsx
if (phase.kind === 'ACTIVE_POINT') {
  const ap = phase;
  return (
    <ActivePoint
      key={`pt-${points.length + 1}`}
      pointNumber={points.length + 1}
      greenScore={greenScore}
      redScore={redScore}
      lineGreen={ap.lineGreen}
      lineRed={ap.lineRed}
      participantsGreen={ap.participantsGreen}
      participantsRed={ap.participantsRed}
      tallies={ap.tallies}
      eventStack={ap.eventStack}
      roster={initial.roster}
      onCommit={(payload) => {
        // Build the StampEvent[] via the chain mapper and commit the point.
        const pairedStamps = payloadToStamps(payload);
        const scorerTeam = payload.kind === 'goal' ? payload.scorerTeam : payload.scorerTeam;
        const isCallahan = payload.kind === 'callahan';
        const withScore   = applyTap(ap.tallies, payload.kind === 'goal' ? payload.scorer : payload.scorer, 'g', +1);
        const withAssist  = (payload.kind === 'goal' && payload.assist)
          ? applyTap(withScore, payload.assist, 'a', +1)
          : withScore;
        const withCal     = isCallahan
          ? applyTap(applyTap(withAssist, payload.scorer, 'c', +1), payload.thrower, 'ta', +1)
          : withAssist;

        const point: CachedPoint = {
          point_number: points.length + 1,
          scoring_team: scorerTeam,
          is_callahan: isCallahan ? 1 : 0,
          participants_green: ap.participantsGreen,
          participants_red:   ap.participantsRed,
          tallies: withCal,
          client_uuid: newClientUuid(),
        };
        const newPoints = [...points, point];
        setPoints(newPoints);
        setGreenScore(newPoints.filter(p => p.scoring_team === 'green').length);
        setRedScore(newPoints.filter(p => p.scoring_team === 'red').length);

        void trackerDb().matchCache.update(initial.matchId, { points: newPoints });
        void enqueue({ matchId: initial.matchId, op: { op: 'POST', payload: point }, client_uuid: point.client_uuid });
        void requestBackgroundSync(initial.matchId);
        void flushOutbox(initial.matchId);

        pairedStamps.forEach(s => bumpRecent(s.pid, s.key, +1));

        setPhase({
          kind: 'REVIEW_POINT',
          committedPointNumber: point.point_number,
          scorerTeam,
          activePointSnapshot: ap,
          pairedStamps,
        });
      }}
      onStampOnly={(payload, registerUndo) => {
        const stamps = payloadToStamps(payload);
        setPhase(prev => {
          if (prev.kind !== 'ACTIVE_POINT') return prev;
          const nextTallies = stamps.reduce((acc, s) => applyTap(acc, s.pid, s.key, +1), prev.tallies);
          const nextStack: TallyEvent[] = [...prev.eventStack, { type: 'stamp', stamps }];
          return { ...prev, tallies: nextTallies, eventStack: nextStack };
        });
        stamps.forEach(s => bumpRecent(s.pid, s.key, +1));
        registerUndo(() => {
          setPhase(prev => {
            if (prev.kind !== 'ACTIVE_POINT') return prev;
            const reverted = stamps.reduce((acc, s) => applyTap(acc, s.pid, s.key, -1), prev.tallies);
            // Pop only if it's still on the top of the stack.
            const top = prev.eventStack[prev.eventStack.length - 1];
            const newStack = (top && top.type === 'stamp' && top.stamps.length === stamps.length && top.stamps.every((t, i) => t.pid === stamps[i].pid && t.key === stamps[i].key))
              ? prev.eventStack.slice(0, -1)
              : prev.eventStack;
            stamps.forEach(s => bumpRecent(s.pid, s.key, -1));
            return { ...prev, tallies: reverted, eventStack: newStack };
          });
        });
      }}
      onSub={(team, outgoing, incoming) => {
        setPhase(prev => {
          if (prev.kind !== 'ACTIVE_POINT') return prev;
          const subEvent: TallyEvent = {
            type: 'sub',
            team,
            prevLine: team === 'green' ? prev.lineGreen : prev.lineRed,
            prevParticipants: team === 'green' ? prev.participantsGreen : prev.participantsRed,
          };
          if (team === 'green') {
            const nextLine = swapAtSlot(prev.lineGreen, outgoing, incoming);
            const nextParts = prev.participantsGreen.includes(incoming) ? prev.participantsGreen : [...prev.participantsGreen, incoming];
            return { ...prev, lineGreen: nextLine, participantsGreen: nextParts, eventStack: [...prev.eventStack, subEvent] };
          }
          const nextLine = swapAtSlot(prev.lineRed, outgoing, incoming);
          const nextParts = prev.participantsRed.includes(incoming) ? prev.participantsRed : [...prev.participantsRed, incoming];
          return { ...prev, lineRed: nextLine, participantsRed: nextParts, eventStack: [...prev.eventStack, subEvent] };
        });
        bumpRecent(incoming, 'name', +1);
      }}
    />
  );
}
```

Add at the top:

```ts
import ActivePoint from './ActivePoint';
import { payloadToStamps } from '@/lib/tracker-chain';
import { swapAtSlot, sortByName } from '@/lib/tracker-line-order';
```

Note: `takeField()` must alpha-sort the chosen line via `sortByName` before constructing the ACTIVE_POINT phase. Update it:

```ts
function takeField() {
  setPhase(prev => {
    if (prev.kind !== 'LINE_SELECT') return prev;
    const ready = LINE_CAP === Infinity
      ? prev.green.length > 0 && prev.red.length > 0
      : prev.green.length === LINE_CAP && prev.red.length === LINE_CAP;
    if (!ready) return prev;
    const greenSorted = sortByName(prev.green, initial.roster);
    const redSorted   = sortByName(prev.red,   initial.roster);
    return {
      kind: 'ACTIVE_POINT',
      lineGreen: greenSorted,
      lineRed: redSorted,
      participantsGreen: [...greenSorted],
      participantsRed:   [...redSorted],
      tallies: {},
      eventStack: [],
    };
  });
}
```

- [ ] **Step 4: Delete the four prompt-phase render branches**

Search for `if (phase.kind === 'GOAL_PROMPT')`, `'CALLAHAN_PROMPT'`, `'ASSIST_PROMPT'`, `'BLOCK_PROMPT'`, `'THROWAWAY_PROMPT'`. Delete each of those entire blocks. Delete the helper `commitPoint` function that today dispatches the prompt transitions (its responsibilities now live in `onCommit` above).

- [ ] **Step 5: Refit REVIEW_POINT to use TileGrid**

In the `REVIEW_POINT` render branch, replace the two `<PlayerRows ... interactive={false}>` calls with `<TileGrid>` instances that render the line in read-only mode. Mark stamped players as `selected` (using a `Set` derived from `rp.pairedStamps`); dim non-line participants.

Add at top: `import { TileGrid } from '@/components/tracker/TileGrid';`

Inside REVIEW_POINT:

```tsx
const stampedPidsGreen = new Set(rp.pairedStamps.filter(s => committedPoint?.participants_green.includes(s.pid)).map(s => s.pid));
const stampedPidsRed   = new Set(rp.pairedStamps.filter(s => committedPoint?.participants_red.includes(s.pid)).map(s => s.pid));
```

```tsx
<TileGrid
  team="green"
  line={committedPoint?.participants_green ?? []}
  roster={initial.roster.filter(r => r.team === 'green')}
  selected={null}
  dim={false}
  subbedIn={new Set()}
  showSkip={false}
  onTap={() => {}}
  onLongPress={() => {}}
/>
```

(Per-tile counters were deferred — REVIEW shows the score-strip + Undo/Tiếp tục, but no per-tile tally numbers. The tally context lives in the History list on the IDLE screen.)

Keep the existing summary card (`GOAL` / `CALLAHAN` banner + scorer/assist/TA lines) — that's the point-closing context the scorekeeper needs.

Remove the now-unused `PlayerRows` helper if no other branch references it. Confirm with grep before deleting.

- [ ] **Step 6: Run the full test suite**

Run: `npm test -- --reporter=basic`
Expected: PASS — all existing + new tests green. (Note: `Tracker.test.tsx` will be rewritten in Task 15. For now, expect it to fail; revisit after that task. Skip it with `npm test -- --exclude="**/Tracker.test.tsx"` if you want to verify the rest.)

- [ ] **Step 7: Lint + typecheck**

Run: `npx tsc --noEmit && npm run lint`
Expected: no errors.

- [ ] **Step 8: Commit**

```bash
git add app/admin/tran-dau/\[matchId\]/track/Tracker.tsx
git -c commit.gpgsign=false commit -m "refactor(tracker): fold prompt phases into ACTIVE_POINT, mount ActivePoint, drop cooldowns"
```

---

## Task 15 — Rewrite `Tracker.test.tsx` for the new chain model

**Files:**
- Modify: `app/admin/tran-dau/[matchId]/track/__tests__/Tracker.test.tsx`

The old tests target the prompt-phase model (e.g. assert a `GOAL_PROMPT` screen appears, click an assist tile inside it). With phases folded, those assertions no longer match. Rewrite to drive the new action-first UI.

- [ ] **Step 1: Read the existing test file**

Run: `cat app/admin/tran-dau/\[matchId\]/track/__tests__/Tracker.test.tsx`
Expected: a list of tests; identify which target prompt phases vs which target IDLE/LINE_SELECT/REVIEW (those can stay).

- [ ] **Step 2: Update the assertions**

For each test that walks through a goal commit: replace per-stat button taps with action-bar + tile-tap sequences. Example transformation:

**Before (prompt-phase model):**
```tsx
await user.click(screen.getByRole('button', { name: /^G \d?$/ })); // per-row G button
await user.click(screen.getByRole('button', { name: 'Green Two' }));
```

**After (action-first model):**
```tsx
await user.click(screen.getByRole('button', { name: 'SCORE' }));
await user.click(screen.getByRole('button', { name: /Green One/ }));
await user.click(screen.getByRole('button', { name: /Green Two/ }));
```

For tests that target the cooldown lock: delete them (cooldown is removed).

For tests that target the long-press sub flow: use the `fireEvent.pointerDown` + `vi.advanceTimersByTime(550)` + `fireEvent.pointerUp` pattern from Task 9.

- [ ] **Step 3: Run the tests**

Run: `npm test -- app/admin/tran-dau/\\[matchId\\]/track/__tests__/Tracker.test.tsx`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add app/admin/tran-dau/\[matchId\]/track/__tests__/Tracker.test.tsx
git -c commit.gpgsign=false commit -m "test(tracker): rewrite Tracker.test.tsx for action-first chain model"
```

---

## Task 16 — Full verification sweep

**Files:** none modified.

- [ ] **Step 1: Run the entire test suite**

Run: `npm test`
Expected: all tests PASS. Note the count delta from baseline — should be roughly +44 tests (5 line-order, 31 chain-reducer, 3 ActionBar, 6 TileGrid, 3 CommitToast, 3 ActivePoint integration) minus any deletions from `Tracker.test.tsx`.

- [ ] **Step 2: Typecheck**

Run: `npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 3: Lint**

Run: `npm run lint`
Expected: no errors.

- [ ] **Step 4: Build**

Run: `npm run build`
Expected: build succeeds (catches Next.js compile-time issues in route handlers / metadata exports).

- [ ] **Step 5: Commit (if any incidental fixes were needed)**

```bash
git status
# If clean, skip. If small fixes, commit them.
```

---

## Task 17 — Manual smoke test

**Files:** none modified. Hand-test in a browser to catch UX regressions the automated tests miss.

- [ ] **Step 1: Seed fresh fixtures**

Run: `npm run seed:e2e`
(Destructive — wipes `data/huc.db*`. Acceptable; this script is built for E2E.)

- [ ] **Step 2: Start dev server**

Run: `npm run dev`
Open mobile viewport in browser DevTools.

- [ ] **Step 3: Walk the checklist**

Log in to `/admin/login` (password from `.env.local`). Open a match in the live tracker. For each item, observe + tick:

- [ ] **3.1** Start a point. LINE_SELECT picks 7 per team. After "Vào sân", names appear alphabetical L→R T→B in 3-col pills.
- [ ] **3.2** SCORE + assist: tap SCORE → tap a TURTLE scorer → tap a TURTLE teammate as assist → REVIEW_POINT screen appears with summary card. Tap Tiếp tục.
- [ ] **3.3** SCORE + skip-assist: SCORE → scorer → SKIP tile → REVIEW_POINT with `A: —` or no assist line. Tiếp tục.
- [ ] **3.4** Cal end-to-end: Cal → tap a TURTLE scorer → tap a DRAGON thrower → REVIEW_POINT with CALLAHAN banner + TA line.
- [ ] **3.5** TA + block: TA → tap a DRAGON thrower → tap a TURTLE defender → toast appears for ~3s with `✓ TA · ... · B: ...` and Undo button. Tap Undo within window → stamps revert (tallies on player tiles no longer show the addition in the next REVIEW or History view).
- [ ] **3.6** TA + skip-block: TA → thrower → SKIP → toast `✓ TA · ... (no B)` auto-dismisses after 3s.
- [ ] **3.7** DR solo: DR → tap a player → toast `✓ DR · ...`.
- [ ] **3.8** ST solo: ST → tap a player → toast `✓ ST · ...`.
- [ ] **3.9** Sub mid-point: long-press a player on the field → SubPicker appears for that team. Pick a bench player → return to ACTIVE_POINT. The new tile sits in the **same grid slot** as the player they replaced. A small `↔` badge sits at the top-right of the subbed-in tile. Commit a point. Next point's IDLE clears the badge.
- [ ] **3.10** Cancel mid-chain: arm SCORE → tap ✕ Huỷ → chain returns to idle, no commit, action bar reset.
- [ ] **3.11** Back mid-chain: arm SCORE → tap scorer → tap ↶ Back → chain returns to pick_scorer, no commit.
- [ ] **3.12** Tap an action while a toast is visible — toast does **not** block; action arms immediately.
- [ ] **3.13** Wrong-team tap during assist step (DRAGON during a TURTLE assist) is silently ignored (no pulse).
- [ ] **3.14** REVIEW_POINT Undo: after a goal, tap Undo → point is removed from history; outbox enqueues a DELETE op; score returns to previous.

- [ ] **Step 4: Tear down**

`Ctrl+C` the dev server.

(No commit — this is a manual sign-off step.)

---

## Self-Review Notes

(Filled at plan completion — verify each spec section maps to at least one task.)

| Spec section | Task(s) |
|---|---|
| Locked decisions table | Tasks 8 (ActionBar order), 13 (compositions) |
| Phase machine reshape | Task 14 |
| Component split | Tasks 8–13 |
| Chain reducer interface | Tasks 2–7 |
| IDLE / armed / picking-continuation / commit UI | Task 13 |
| Long-press → SubPicker + sub-in badge | Tasks 9 (badge) + 11 (picker) + 13 (wiring) |
| Cancel vs Back | Tasks 2–6 (reducer), 13 (UI) |
| Ineligible tap = silent | Tasks 2–7 (reducer returns `invalid`) |
| REVIEW_POINT refit | Task 14 step 5 |
| CommitToast | Task 12 + 13 wiring |
| Cooldown removal | Task 14 step 2 |
| Visual feedback summary | Tasks 8, 9, 10, 12 |
| Out-of-scope items | Honored (no changes to listed files) |
| Testing — pure layer | Tasks 1–7 |
| Testing — component layer | Tasks 8, 9, 12, 13 |
| Manual smoke | Task 17 |
| Sub-in badge spec | Tasks 9 + 13 + 17.3.9 |
| Slot-preserving sub | Tasks 1 (`swapAtSlot`) + 14 (`onSub`) + 17.3.9 |
