# Clickable Match Rows Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Wire two public surfaces (`MatchdayCard` match rows and `PlayerProfile` per-match log cards) so each navigates to the existing per-game detail page at `/tran-dau/[matchId]`.

**Architecture:** Wrap the clickable element in a Next `<Link>` for whole-card tap target, native prefetch, and middle-click open-in-tab. Mirrors the pattern already in use at `app/admin/lich-tran/page.tsx:64-78`. No new components, no client-side handlers, no server changes.

**Tech Stack:** Next.js 16 (`next/link`), Tailwind v4 utility classes. Vitest exists for `lib/` only — project has no component test harness, so verification is manual smoke via `npm run dev` + browser, plus `npx tsc --noEmit` for type safety. This matches the existing convention for presentational changes.

**Spec:** `docs/superpowers/specs/2026-05-20-clickable-match-rows-design.md`

---

## File Structure

- Modify: `components/MatchdayCard.tsx` — `MatchRow` becomes a `<Link>` for `completed` + `upcoming`; stays a `<div>` for `cancelled`.
- Modify: `components/PlayerProfile.tsx` — per-match log card's outer `<article>` becomes a `<Link>`.

Both files are presentational. No new modules.

---

## Task 1: Make `MatchdayCard` match rows clickable

**Files:**
- Modify: `components/MatchdayCard.tsx`

- [ ] **Step 1: Confirm current state**

Open `components/MatchdayCard.tsx`. Verify:
- File has no `import Link` line.
- `MatchRow` is a function returning a `<div>` in two branches.
- The `<article>` wrapper at line 25 contains `matchday.matches.map(m => <MatchRow ... />)`.

- [ ] **Step 2: Add the `Link` import**

At the top of the file (immediately above the existing imports), add:

```tsx
import Link from 'next/link';
```

The file currently imports only `formatMatchdayDateShort` from `@/lib/date`. After this step the top of the file reads:

```tsx
import Link from 'next/link';
import { formatMatchdayDateShort } from '@/lib/date';
```

- [ ] **Step 3: Replace `MatchRow` body**

Replace the entire `MatchRow` function (currently at `components/MatchdayCard.tsx:51-75`) with the version below. The change:
- `cancelled` rows stay as inert `<div>` (no detail worth surfacing).
- Both other branches' root element becomes `<Link href={`/tran-dau/${match.id}`}>` with `no-underline text-inherit` so type colour stays.

```tsx
function MatchRow({ match }: { match: MatchSummary }) {
  if (match.status === 'cancelled') {
    return (
      <div className="flex items-center gap-2.5 opacity-40">
        <span className="font-sans text-[10px] font-extrabold tracking-wider text-ink-500">T{match.match_number}</span>
        <span className="h-[22px] w-[22px] rounded-full border-2 border-ink-900 bg-green-500" />
        <span className="font-display text-lg font-black italic text-ink-500">vs</span>
        <span className="h-[22px] w-[22px] rounded-full border-2 border-ink-900 bg-red-500" />
      </div>
    );
  }
  if (match.status !== 'completed' || match.green_score === null || match.red_score === null) {
    return (
      <Link href={`/tran-dau/${match.id}`} className="flex items-center gap-2.5 no-underline text-inherit">
        <span className="font-sans text-[10px] font-extrabold tracking-wider text-ink-500">T{match.match_number}</span>
        <span className="h-[22px] w-[22px] rounded-full border-2 border-ink-900 bg-green-500" />
        <span className="font-display text-lg font-black italic text-ink-500">vs</span>
        <span className="h-[22px] w-[22px] rounded-full border-2 border-ink-900 bg-red-500" />
      </Link>
    );
  }
  const greenWon = match.green_score > match.red_score;
  return (
    <Link href={`/tran-dau/${match.id}`} className="flex flex-wrap items-center gap-3 no-underline text-inherit">
      <span className="font-sans text-[10px] font-extrabold tracking-wider text-ink-500">T{match.match_number}</span>
      <span className={`h-7 w-7 rounded-full border-2 border-ink-900 bg-green-500 ${greenWon ? '' : 'opacity-40'}`} />
      <span className="flex items-baseline gap-1 font-num text-[22px] font-black italic leading-none tabular-nums">
        <span className={greenWon ? 'text-ink-900' : 'text-ink-500'}>{match.green_score}</span>
        <span className="text-base font-bold not-italic text-ink-300">–</span>
        <span className={!greenWon ? 'text-ink-900' : 'text-ink-500'}>{match.red_score}</span>
      </span>
      <span className={`h-7 w-7 rounded-full border-2 border-ink-900 bg-red-500 ${!greenWon ? '' : 'opacity-40'}`} />
    </Link>
  );
}
```

Note: the cancelled branch was previously folded into the placeholder branch with conditional `opacity-40`. We split it out so the cancelled path stays a `<div>` while upcoming stays clickable.

- [ ] **Step 4: Type check**

Run from the repo root:

```bash
npx tsc --noEmit
```

Expected: no output (clean).

If errors mention `MatchSummary.status` being too narrow to include `'cancelled'`, double-check the existing type at `components/MatchdayCard.tsx:7` — it should already include `'cancelled'`. No change needed.

- [ ] **Step 5: Manual smoke**

Start dev server:

```bash
npm run dev
```

Navigate to `http://localhost:3000/tran-dau`. Verify:
- A completed-match row (e.g. `T1 ⚫ 15–12 ⚫`) is clickable; clicking lands on `/tran-dau/<id>`.
- An upcoming-match row (the `T? vs T?` placeholder) is clickable; the detail page renders with no scores.
- If a cancelled row exists in your seed, it stays dimmed and is not clickable. (If no cancelled row exists, this is OK — skip.)
- Type styling (font weight, colour) on the score numerals looks the same as before — no underline, no blue link colour.

Stop the dev server (Ctrl-C).

- [ ] **Step 6: Commit**

```bash
git add components/MatchdayCard.tsx
git -c commit.gpgsign=false commit -m "feat(public): make matchday match rows link to game detail"
```

---

## Task 2: Make `PlayerProfile` per-match log card clickable

**Files:**
- Modify: `components/PlayerProfile.tsx`

- [ ] **Step 1: Confirm current state**

Open `components/PlayerProfile.tsx`. Verify:
- Whether `import Link from 'next/link'` already exists (it likely does not — check before adding).
- The per-match log card is a function returning `<article className="overflow-hidden rounded-xl border border-ink-200 bg-white shadow-[0_4px_0_var(--color-ink-900)]">` near line 156, and the function has the variable `g` typed as `MatchLog` (which carries `match_id`).

- [ ] **Step 2: Add the `Link` import (if not already present)**

If `import Link from 'next/link'` is not in the file, add it at the top alongside the other imports.

- [ ] **Step 3: Convert outer `<article>` to `<Link>`**

Replace exactly this opening tag (currently at `components/PlayerProfile.tsx:156`):

```tsx
    <article className="overflow-hidden rounded-xl border border-ink-200 bg-white shadow-[0_4px_0_var(--color-ink-900)]">
```

with:

```tsx
    <Link href={`/tran-dau/${g.match_id}`} className="block overflow-hidden rounded-xl border border-ink-200 bg-white no-underline text-inherit shadow-[0_4px_0_var(--color-ink-900)]">
```

Then find the matching closing `</article>` (the last line of the same JSX block, before the closing `);` of the function) and replace it with `</Link>`.

The inner JSX (header strip, ĐIỂM column, per-stat grid) stays unchanged.

- [ ] **Step 4: Type check**

```bash
npx tsc --noEmit
```

Expected: no output.

- [ ] **Step 5: Manual smoke**

```bash
npm run dev
```

Navigate to `http://localhost:3000/dia-thu/<a-player-id-from-seed>` (any player who has at least one completed game). Verify:
- Each per-match log card is clickable; clicking lands on `/tran-dau/<match_id>` for the right match.
- The W/L/D tinted header strip still renders with the correct background colour.
- The ĐIỂM column accent colour (green/red) is unchanged.
- No underline on text inside the card.

Stop dev server.

- [ ] **Step 6: Commit**

```bash
git add components/PlayerProfile.tsx
git -c commit.gpgsign=false commit -m "feat(public): make player-profile match log link to game detail"
```

---

## Task 3: Final verification + push

- [ ] **Step 1: Full type check + lint**

```bash
npx tsc --noEmit
npm run lint
```

Both should exit clean. If lint warns about unused imports in the touched files, remove them.

- [ ] **Step 2: Re-smoke both surfaces in one pass**

```bash
npm run dev
```

- Open `/tran-dau`, click a completed match row → detail page loads → use browser back → still on list.
- Open `/dia-thu/<id>`, click a log card → detail page loads → back → still on profile.
- Right-click a row → "Open link in new tab" works (confirms `<Link>` is a real anchor, not a JS handler).
- On mobile width (DevTools narrow viewport ≤ 480px), tap target is the whole row.

Stop dev server.

- [ ] **Step 3: Push**

```bash
git push origin main
```
