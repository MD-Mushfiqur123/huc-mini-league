# Temporarily Lift 5-a-side Line Cap Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a build-time env flag `NEXT_PUBLIC_LIFT_LINE_CAP=1` that removes the hard-coded 5-player-per-side line cap in the live tracker, so the admin can field arbitrary-size lines for a single weekend of testing. Default behaviour (flag unset) is unchanged.

**Architecture:** Single module-scope constant `LINE_CAP` in `Tracker.tsx`, derived from `process.env.NEXT_PUBLIC_LIFT_LINE_CAP`. All four hard-coded `5`s in the tracker (line-select cap, takeField gate, button label denominator, REVIEW slice) read `LINE_CAP` instead. No DB, schema, scoring, or public UI changes. No new tests — temporary scope; existing test suite must keep passing.

**Tech Stack:** Next.js 16 client component (`'use client'`), React 19, TypeScript. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-05-23-lift-line-cap-design.md`

---

## File Structure

- **Modify:** `app/admin/tran-dau/[matchId]/track/Tracker.tsx` — add `LINE_CAP` module constant; swap four hard-coded `5`s for `LINE_CAP`-aware expressions.
- **Modify:** `.env.example` — document the new env var with a commented-out line.

No new files. No file splits.

---

## Task 1: Lift the cap in Tracker.tsx

**Files:**
- Modify: `app/admin/tran-dau/[matchId]/track/Tracker.tsx` (module-scope insert near top, then L166, L173, L376, L817, L827)

- [ ] **Step 1: Add `LINE_CAP` module constant**

Open `app/admin/tran-dau/[matchId]/track/Tracker.tsx`. Below the imports block (after line 8 `import { applyTap, ...} from '@/lib/tracker-stamps';`), add a blank line then this constant — outside any component, at module scope:

```ts
const LINE_CAP: number = process.env.NEXT_PUBLIC_LIFT_LINE_CAP === '1' ? Infinity : 5;
```

The explicit `: number` annotation is required because TypeScript would otherwise widen the literal `5` to `number` on one branch but keep `Infinity` typed as `number` already — explicit annotation avoids a union with `5`-literal that would break later equality comparisons.

- [ ] **Step 2: Replace the L166 line-select toggle cap**

Find the line in `toggle()`:

```ts
const next = arr.includes(pid) ? arr.filter(x => x !== pid) : (arr.length < 5 ? [...arr, pid] : arr);
```

Replace with:

```ts
const next = arr.includes(pid) ? arr.filter(x => x !== pid) : (arr.length < LINE_CAP ? [...arr, pid] : arr);
```

(One-character swap: `5` → `LINE_CAP`. `arr.length < Infinity` is always true, so when uncapped every tap appends.)

- [ ] **Step 3: Replace the L173 takeField gate**

Find the guard in `takeField()`:

```ts
if (prev.kind !== 'LINE_SELECT' || prev.green.length !== 5 || prev.red.length !== 5) return prev;
```

Replace with:

```ts
const ready = LINE_CAP === Infinity
  ? prev.green.length > 0 && prev.red.length > 0
  : prev.green.length === LINE_CAP && prev.red.length === LINE_CAP;
if (prev.kind !== 'LINE_SELECT' || !ready) return prev;
```

Strict `=== LINE_CAP` would never fire when `LINE_CAP=Infinity`. The uncapped branch requires `> 0` on each side so takeField cannot proceed with an empty team.

- [ ] **Step 4: Replace the L376 button label**

Find the button content:

```tsx
<AdminButton fullWidth variant="primary" onClick={takeField}>
  Vào sân ({phase.green.length}/5 · {phase.red.length}/5)
</AdminButton>
```

Replace the inner text with a conditional:

```tsx
<AdminButton fullWidth variant="primary" onClick={takeField}>
  {LINE_CAP === Infinity
    ? `Vào sân (${phase.green.length} · ${phase.red.length})`
    : `Vào sân (${phase.green.length}/5 · ${phase.red.length}/5)`}
</AdminButton>
```

When uncapped, drop the `/5` denominator and just show the two counters.

- [ ] **Step 5: Replace the L817 / L827 REVIEW slice**

Find the two `PlayerRows` instances in the REVIEW_POINT block (around line 815–832). The current `line` props are:

```tsx
line={committedPoint.participants_green.slice(0, 5)}
// ...
line={committedPoint.participants_red.slice(0, 5)}
```

Replace each with:

```tsx
line={LINE_CAP === Infinity ? committedPoint.participants_green : committedPoint.participants_green.slice(0, 5)}
// ...
line={LINE_CAP === Infinity ? committedPoint.participants_red : committedPoint.participants_red.slice(0, 5)}
```

When uncapped, render the full participants list (which may exceed 5).

- [ ] **Step 6: Type-check**

Run: `npx tsc --noEmit`
Expected: no errors. If `LINE_CAP` is somehow inferred as `5 | typeof Infinity` (a narrow union), the explicit `: number` annotation from Step 1 should prevent it; if you still see a TS error on the `=== Infinity` comparisons, double-check the annotation is `number` not omitted.

- [ ] **Step 7: Lint**

Run: `npm run lint`
Expected: no errors.

- [ ] **Step 8: Run existing test suite**

Run: `npm test`
Expected: all tests pass (no test changes; existing suite asserts behaviour at default cap, and this task is run with the env flag unset).

- [ ] **Step 9: Commit**

```bash
git add app/admin/tran-dau/[matchId]/track/Tracker.tsx
git -c commit.gpgsign=false commit -m "feat(tracker): gate 5-a-side line cap behind NEXT_PUBLIC_LIFT_LINE_CAP"
```

---

## Task 2: Document the env var

**Files:**
- Modify: `.env.example`

- [ ] **Step 1: Append commented-out flag to `.env.example`**

Open `.env.example`. After the existing `ADMIN_PASSWORD=huc2026` line, append a blank line then:

```
# NEXT_PUBLIC_LIFT_LINE_CAP=1   # temp: lift 5-a-side cap for testing (rebuild required)
```

Resulting file:

```
# Copy to .env.local and fill in your values.
# Loaded by Next.js dev (via dotenv) and by docker compose (env_file in docker-compose.yml).
ADMIN_PASSWORD=huc2026

# NEXT_PUBLIC_LIFT_LINE_CAP=1   # temp: lift 5-a-side cap for testing (rebuild required)
```

- [ ] **Step 2: Commit**

```bash
git add .env.example
git -c commit.gpgsign=false commit -m "docs(env): document NEXT_PUBLIC_LIFT_LINE_CAP flag"
```

---

## Task 3: Manual smoke verification

This task has no commit. It is a verification gate to confirm both code paths work before declaring the implementation done. Run it locally; do not commit anything.

**Files:** none (manual browser session)

- [ ] **Step 1: Smoke test the default path (flag unset)**

Ensure `NEXT_PUBLIC_LIFT_LINE_CAP` is not set in `.env.local`. Then:

```bash
npm run seed:e2e
npm run dev
```

In a browser, log into `/admin/login` with `ADMIN_PASSWORD`, navigate to `/admin/ghi-tran`, pick any upcoming match, open the live tracker (`/admin/tran-dau/[matchId]/track`). Enter LINE_SELECT.

Expected:
- Tapping a 6th player on either team is silently ignored (cap reached).
- Button label reads `Vào sân (5/5 · 5/5)` when both teams have 5; reads `Vào sân (3/5 · 4/5)` etc. while filling.
- Button only triggers takeField when both sides have exactly 5.
- After a goal commits and you reach REVIEW_POINT, both team rows show 5 players.

If any of these fail, the default path is broken — go back to Task 1 and fix.

- [ ] **Step 2: Smoke test the uncapped path (flag set)**

Stop the dev server. Edit `.env.local` (create from `.env.example` if absent) and add:

```
NEXT_PUBLIC_LIFT_LINE_CAP=1
```

Restart:

```bash
npm run dev
```

`NEXT_PUBLIC_*` is inlined at build/dev-server start — restart is required, hot reload alone won't pick it up.

Repeat the same tracker flow. Expected:
- LINE_SELECT accepts 6, 7, 8+ players per team.
- Button label reads `Vào sân (6 · 7)` etc. — no `/5` denominator.
- Button triggers takeField as long as both teams have ≥1 player (try 5 vs 7 — should work).
- REVIEW_POINT after a goal renders all participants on each team, not just the first 5.

If any of these fail, go back to Task 1 and fix.

- [ ] **Step 3: Confirm revert path works**

Remove the line from `.env.local` (or set `NEXT_PUBLIC_LIFT_LINE_CAP=0`). Restart `npm run dev`. Confirm cap is back to 5 (button label shows `/5`, 6th tap rejected). This validates the revert procedure documented in the spec.

No commit. After this step the implementation is done and the env var is in your hands.

---

## Post-implementation notes

- The flag is set/unset in `.env.local` on the host running the app. Production: set/unset on the deployment env and rebuild + restart. There is no admin UI for it.
- After the testing weekend: remove `NEXT_PUBLIC_LIFT_LINE_CAP` from `.env.local`, rebuild (`npm run build`), restart, and run `npm run seed:e2e` to wipe any 6v6+ test data.
- This plan is intentionally minimal — no new tests, no schema change, no UI polish. Anything beyond reverting the cap is out of scope per the spec.
