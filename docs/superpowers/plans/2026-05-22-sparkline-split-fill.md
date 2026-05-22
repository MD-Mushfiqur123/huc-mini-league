# Sparkline Split-Fill Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Split sparkline fill + line stroke at the zero baseline — green above zero, red below — on the player profile weekly-score chart.

**Architecture:** Add two SVG `<clipPath>` definitions (above-zero rect, below-zero rect) inside the existing `<svg>` in `components/PlayerProfile.tsx` `Sparkline`. Render the existing fill polygon twice (once clipped above, green; once clipped below, red) and the existing line path twice (clipped green above + red below). Use `React.useId()` for collision-free clipPath ids.

**Tech Stack:** React 19, Next.js 16, SVG, Tailwind v4 design tokens (`--color-green-700`, `--color-red-500`).

**Spec:** `docs/superpowers/specs/2026-05-22-sparkline-split-fill-design.md`

---

### Task 1: Add `useId` import + clipPath defs

**Files:**
- Modify: `components/PlayerProfile.tsx:1-5` (import), `components/PlayerProfile.tsx:112-140` (`Sparkline`)

- [ ] **Step 1: Add `useId` to React import**

`components/PlayerProfile.tsx` currently has no explicit React import (only side-effect / type imports). Add at the top of the file alongside existing imports:

```tsx
'use client';

import { useId } from 'react';
import Link from 'next/link';
import { Eyebrow, WLDChip } from './ui/tokens';
import { computeScore, computeMatchScore, formatScore } from '@/lib/scoring';
```

- [ ] **Step 2: Call `useId` at top of `Sparkline`**

Inside `Sparkline`, immediately after the destructured `{ pts }` argument and before any constants, add:

```tsx
function Sparkline({ pts }: { pts: { week: number; val: number }[] }) {
  const uid = useId();
  const W = 800, H = 128, padX = 14, padTop = 28, padBottom = 22;
  // ...existing geometry math unchanged
```

- [ ] **Step 3: Insert `<defs>` with two clipPaths inside the `<svg>`**

In the JSX returned by `Sparkline`, replace the opening of the `<svg>` body. Current first child is the zero-baseline `<line>`. Add `<defs>` before it:

```tsx
return (
  <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full">
    <defs>
      <clipPath id={`clipAbove-${uid}`}>
        <rect x="0" y="0" width={W} height={zeroY} />
      </clipPath>
      <clipPath id={`clipBelow-${uid}`}>
        <rect x="0" y={zeroY} width={W} height={H - zeroY} />
      </clipPath>
    </defs>
    <line x1={padX} x2={W - padX} y1={zeroY} y2={zeroY} stroke="var(--color-ink-200)" strokeWidth="1" />
    {/* fill + stroke paths follow — replaced in Task 2 */}
```

- [ ] **Step 4: Type check**

Run: `npx tsc --noEmit`
Expected: no errors. (`useId` returns string, used in template literal — should be fine.)

- [ ] **Step 5: Commit**

```bash
git add components/PlayerProfile.tsx
git -c commit.gpgsign=false commit -m "feat(profile): add clipPath defs for sparkline zero split"
```

---

### Task 2: Split fill polygon into above/below clipped paths

**Files:**
- Modify: `components/PlayerProfile.tsx` (`Sparkline` JSX, the single fill `<path>` at current line 129)

- [ ] **Step 1: Replace single fill path with two clipped copies**

Locate the existing fill `<path>`:

```tsx
<path d={`${d} L ${dots[dots.length - 1].x} ${zeroY} L ${dots[0].x} ${zeroY} Z`} fill="rgba(116,187,1,0.18)" />
```

Replace with:

```tsx
<path
  d={`${d} L ${dots[dots.length - 1].x} ${zeroY} L ${dots[0].x} ${zeroY} Z`}
  fill="rgba(116,187,1,0.18)"
  clipPath={`url(#clipAbove-${uid})`}
/>
<path
  d={`${d} L ${dots[dots.length - 1].x} ${zeroY} L ${dots[0].x} ${zeroY} Z`}
  fill="rgba(239,68,68,0.18)"
  clipPath={`url(#clipBelow-${uid})`}
/>
```

- [ ] **Step 2: Type check**

Run: `npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add components/PlayerProfile.tsx
git -c commit.gpgsign=false commit -m "feat(profile): split sparkline fill green/red at zero"
```

---

### Task 3: Split line stroke into above/below clipped paths

**Files:**
- Modify: `components/PlayerProfile.tsx` (`Sparkline` JSX, the single stroke `<path>` at current line 130)

- [ ] **Step 1: Replace single stroke path with two clipped copies**

Locate the existing stroke `<path>`:

```tsx
<path d={d} fill="none" stroke="var(--color-green-700)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
```

Replace with:

```tsx
<path
  d={d}
  fill="none"
  stroke="var(--color-green-700)"
  strokeWidth="3"
  strokeLinecap="round"
  strokeLinejoin="round"
  clipPath={`url(#clipAbove-${uid})`}
/>
<path
  d={d}
  fill="none"
  stroke="var(--color-red-500)"
  strokeWidth="3"
  strokeLinecap="round"
  strokeLinejoin="round"
  clipPath={`url(#clipBelow-${uid})`}
/>
```

- [ ] **Step 2: Type check**

Run: `npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 3: Lint**

Run: `npm run lint`
Expected: no errors in `components/PlayerProfile.tsx`.

- [ ] **Step 4: Commit**

```bash
git add components/PlayerProfile.tsx
git -c commit.gpgsign=false commit -m "feat(profile): split sparkline line stroke green/red at zero"
```

---

### Task 4: Manual visual verification on dev server

**Files:** none modified — verification only.

- [ ] **Step 1: Start dev server**

Run: `npm run dev`
Expected: Turbopack server boots at http://localhost:3000.

- [ ] **Step 2: Pick a player with mixed (positive + negative) weekly scores**

If no such player exists in current DB, run `npm run seed:e2e` first to get fresh fixture data (DESTRUCTIVE — only if working DB is disposable).

Navigate to `/dia-thu/<id>` for that player.

- [ ] **Step 3: Verify mixed-case rendering**

Expected:
- Above-zero portions of curve: light-green fill + green-700 line stroke.
- Below-zero portions: light-red fill + red-500 line stroke.
- Crossing at zero baseline is clean — no gap, no overlap, no jagged seam.
- Dot strokes unchanged (negative dots already render red per `pt.val < 0`).

- [ ] **Step 4: Verify all-positive case**

Navigate to a profile where every week score ≥ 0. Expected: chart looks unchanged from before (green fill + green line throughout, red invisible because below-clip rect collapses to zero height).

- [ ] **Step 5: Verify all-negative case**

If no all-negative player exists naturally, skip — the clip math is symmetric and the mixed case already exercises both clips. Note in commit message that all-negative was not visually verified.

- [ ] **Step 6: Check browser console**

Expected: no React warnings, no SVG validation warnings, no clipPath id collisions reported.

- [ ] **Step 7: Stop dev server**

`Ctrl-C` in the dev terminal.

---

## Acceptance

- All-positive sparkline: visually identical to pre-change.
- All-negative sparkline: red fill + red line throughout (not visually verified if no such player; clip math is symmetric).
- Mixed sparkline: split fill + split line stroke at zero baseline, clean crossing.
- `npx tsc --noEmit` clean, `npm run lint` clean.
- No console warnings.

## Notes

- Sparkline is a non-exported internal helper — no unit test added. Manual verification is the test plan per the spec.
- `useId` chosen over a hash of `pts` for stability across re-renders and SSR.
- Red fill uses literal `rgba(239,68,68,0.18)` rather than a CSS variable because the existing green fill is also literal (`rgba(116,187,1,0.18)`) — keeps the diff symmetric. If the codebase later introduces a `--color-red-fill` token, update both sides together.
