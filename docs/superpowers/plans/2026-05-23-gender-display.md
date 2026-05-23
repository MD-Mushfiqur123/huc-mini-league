# Gender Display Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace role text on leaderboard rows with gender (Nam / Nữ) using gender-coded colors, and add a matching gender chip next to the player name on the player profile header.

**Architecture:** New helper module `lib/gender.ts` exports `genderLabel(g)` returning `'Nam' | 'Nữ'` and `genderColorClass(g)` returning `'text-ink-700' | 'text-red-600'`. Two call sites in `components/Leaderboard.tsx` (mobile + desktop body rows) consume both helpers to render colored gender text. `components/PlayerProfile.tsx` extends `SeasonTotals` with `gender`, wraps the name in a flex container, and adds a styled chip.

**Tech Stack:** React 19, Next.js 16 server components, Tailwind v4.

**Spec:** `docs/superpowers/specs/2026-05-23-gender-display-design.md`

Per spec: no new unit tests. The helpers are two-line pure functions; UI changes are label/color swaps. Verification is `tsc` + `lint` + `build`.

---

## File Structure

| File | Action | Responsibility |
|---|---|---|
| `lib/gender.ts` | Create | `genderLabel` + `genderColorClass` pure helpers |
| `components/Leaderboard.tsx` | Modify | Mobile (line ~116) + desktop (line ~182) row renderers use gender instead of role |
| `components/PlayerProfile.tsx` | Modify | `SeasonTotals` adds `gender`; header wraps name + adds gender chip |

---

## Task 1: Create `lib/gender.ts` helper

**Files:**
- Create: `lib/gender.ts`

- [ ] **Step 1: Create the helper module**

Create `lib/gender.ts` with this exact content:

```ts
import type { Gender } from './leaderboard';

export function genderLabel(g: Gender): string {
  return g === 'female' ? 'Nữ' : 'Nam';
}

export function genderColorClass(g: Gender): string {
  return g === 'female' ? 'text-red-600' : 'text-ink-700';
}
```

- [ ] **Step 2: Type-check**

Run: `npx tsc --noEmit`
Expected: PASS for `lib/gender.ts`. (The pre-existing `lib/__tests__/migrate-date-format.test.ts` error is unrelated and can be ignored.)

- [ ] **Step 3: Commit**

```bash
git add lib/gender.ts
git -c commit.gpgsign=false commit -m "feat(gender): add genderLabel + genderColorClass helpers"
```

---

## Task 2: Migrate Leaderboard rows to gender display

**Files:**
- Modify: `components/Leaderboard.tsx`

- [ ] **Step 1: Add import**

Open `components/Leaderboard.tsx`. Add this import after the existing imports near the top of the file:

```ts
import { genderLabel, genderColorClass } from '@/lib/gender';
```

- [ ] **Step 2: Update mobile row (line ~116)**

Locate this line inside the `mobileBody` block:

```tsx
<span className="font-sans text-[10px] font-bold uppercase tracking-wider text-ink-500">{p.role}</span>
```

Replace with:

```tsx
<span className={`font-sans text-[10px] font-bold uppercase tracking-wider ${genderColorClass(p.gender)}`}>{genderLabel(p.gender)}</span>
```

- [ ] **Step 3: Update desktop row (line ~182)**

Locate this line inside the desktop left-pane body (inside `<div ref={bodyLeftPaneRef} ...>`):

```tsx
<span className="font-sans text-[10px] font-bold uppercase tracking-wider text-ink-500">{p.role}</span>
```

Replace with the exact same JSX as Step 2:

```tsx
<span className={`font-sans text-[10px] font-bold uppercase tracking-wider ${genderColorClass(p.gender)}`}>{genderLabel(p.gender)}</span>
```

- [ ] **Step 4: Type-check**

Run: `npx tsc --noEmit`
Expected: PASS. Ignore pre-existing `migrate-date-format` error.

- [ ] **Step 5: Lint**

Run: `npm run lint 2>&1 | grep "components/Leaderboard.tsx"`
Expected: no NEW warnings or errors attributable to your changes. (Pre-existing `Leaderboard.tsx` lint issues from earlier work are noise; only fail if a new issue appears in the lines you touched.)

- [ ] **Step 6: Commit**

```bash
git add components/Leaderboard.tsx
git -c commit.gpgsign=false commit -m "feat(leaderboard): show gender (Nam/Nữ) in row eyebrow instead of role"
```

---

## Task 3: Add gender chip to PlayerProfile header

**Files:**
- Modify: `components/PlayerProfile.tsx`

- [ ] **Step 1: Add import**

Open `components/PlayerProfile.tsx`. Add this import near the existing imports:

```ts
import { genderLabel, genderColorClass } from '@/lib/gender';
```

- [ ] **Step 2: Extend `SeasonTotals` type (line ~8)**

Locate:

```ts
type SeasonTotals = { name: string; role: string; matches_played: number; g: number; a: number; b: number; ta: number; d: number; stl: number; c: number; pp: number; pd: number; apps_green: number; apps_red: number; w: number; l: number; };
```

Replace with:

```ts
type SeasonTotals = { name: string; role: string; gender: 'male' | 'female'; matches_played: number; g: number; a: number; b: number; ta: number; d: number; stl: number; c: number; pp: number; pd: number; apps_green: number; apps_red: number; w: number; l: number; };
```

- [ ] **Step 3: Wrap name in flex container + add chip (line ~44)**

Locate the existing `<h1>` line inside the green-500 header section:

```tsx
<h1 className="m-0 font-display font-black italic leading-[0.95] tracking-tight text-ink-900" style={{ fontSize: 'clamp(32px, 5vw, 52px)' }}>{totals.name}</h1>
```

Replace that single line with this block:

```tsx
<div className="flex flex-wrap items-center gap-3">
  <h1 className="m-0 font-display font-black italic leading-[0.95] tracking-tight text-ink-900" style={{ fontSize: 'clamp(32px, 5vw, 52px)' }}>{totals.name}</h1>
  <span className={`shrink-0 rounded-full border-2 border-ink-900 bg-white px-3 py-1 font-sans text-[11px] font-extrabold uppercase tracking-wider shadow-[0_2px_0_var(--color-ink-900)] ${genderColorClass(totals.gender)}`}>
    {genderLabel(totals.gender)}
  </span>
</div>
```

- [ ] **Step 4: Type-check**

Run: `npx tsc --noEmit`
Expected: PASS. Verify no new errors in `components/PlayerProfile.tsx` or its consumer `app/dia-thu/[id]/page.tsx`. The latter already passes `LeaderboardEntry` (which has `gender`) into `totalsRow`, so the new `SeasonTotals.gender` field is satisfied without further edits.

- [ ] **Step 5: Lint**

Run: `npm run lint 2>&1 | grep "components/PlayerProfile.tsx"`
Expected: no NEW warnings on touched lines.

- [ ] **Step 6: Production build**

Run: `npm run build`
Expected: build succeeds (the dia-thu route uses `dynamic = 'force-dynamic'` so no static pre-render to worry about).

- [ ] **Step 7: Commit**

```bash
git add components/PlayerProfile.tsx
git -c commit.gpgsign=false commit -m "feat(profile): add gender chip next to player name"
```

---

## Final verification

- [ ] Run `npm test` — confirm 138 tests pass (one pre-existing unrelated suite failure for `migrate-date-format.test.ts` is acceptable).
- [ ] Run `npx tsc --noEmit` — confirm only the pre-existing unrelated error remains.
- [ ] Run `npm run build` — confirm production build succeeds.
- [ ] Optional manual smoke: `npm run dev`, open `/` and click a player to navigate to their `/dia-thu/[id]` profile. Confirm leaderboard rows show colored Nam/Nữ and profile header shows the gender chip next to the player name.
