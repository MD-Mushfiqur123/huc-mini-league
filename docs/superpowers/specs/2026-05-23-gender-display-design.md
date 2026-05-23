# Gender Display on Leaderboard + Player Profile

**Date:** 2026-05-23
**Status:** Design

## Problem

Today the leaderboard renders the player role (`HANDLER` / `CUTTER`) as a small uppercase eyebrow under the player name. Role is not the most useful at-a-glance attribute on a hat-format league surface — gender (Nam / Nữ) carries more signal because the female-first tiebreaker and male/female mix are visible league-wide concerns.

The player profile header shows `HỒ SƠ ĐĨA THỦ · {role}` as eyebrow text but does not surface gender at all.

## Goal

- Leaderboard rows show gender (Nam / Nữ) in place of role, colored to communicate gender at a glance.
- Player profile shows a gender chip next to the player name, using the same colors as the leaderboard text.
- Profile keeps the existing role eyebrow.

## Color tokens

Both surfaces share the same two color tokens:

- Female (`Nữ`) → `text-red-600` (#C42118)
- Male (`Nam`) → `text-ink-700` (#2A332B)

Tokens are existing palette entries in `app/globals.css`. No new tokens.

## Helper module

New file `lib/gender.ts`. Two pure functions, no runtime deps:

```ts
import type { Gender } from './leaderboard';

export function genderLabel(g: Gender): string {
  return g === 'female' ? 'Nữ' : 'Nam';
}

export function genderColorClass(g: Gender): string {
  return g === 'female' ? 'text-red-600' : 'text-ink-700';
}
```

`Gender` is already exported from `lib/leaderboard.ts` as `'male' | 'female'`.

## Leaderboard (`components/Leaderboard.tsx`)

Two call sites — mobile body (line ~116) and desktop body (line ~182). Both render:

```tsx
<span className="font-sans text-[10px] font-bold uppercase tracking-wider text-ink-500">{p.role}</span>
```

Replace with:

```tsx
<span className={`font-sans text-[10px] font-bold uppercase tracking-wider ${genderColorClass(p.gender)}`}>
  {genderLabel(p.gender)}
</span>
```

`LeaderboardEntry` already includes `gender: Gender`; no prop or type changes needed.

## Player profile (`components/PlayerProfile.tsx`)

Extend `SeasonTotals` (line 8) to include `gender: 'male' | 'female';`.

Header line 44 (currently a bare `<h1>`) gets wrapped in a flex container that holds name + gender chip:

```tsx
<div className="flex flex-wrap items-center gap-3">
  <h1 className="m-0 font-display font-black italic leading-[0.95] tracking-tight text-ink-900" style={{ fontSize: 'clamp(32px, 5vw, 52px)' }}>
    {totals.name}
  </h1>
  <span className={`shrink-0 rounded-full border-2 border-ink-900 bg-white px-3 py-1 font-sans text-[11px] font-extrabold uppercase tracking-wider shadow-[0_2px_0_var(--color-ink-900)] ${genderColorClass(totals.gender)}`}>
    {genderLabel(totals.gender)}
  </span>
</div>
```

Chip uses the existing "rounded pill" pattern (white bg, ink-900 border, shadow) seen on the home-page `20 ĐĨA THỦ` chip. Text colors per the shared `genderColorClass`.

The eyebrow `HỒ SƠ ĐĨA THỦ · {totals.role}` (line 43) is unchanged — role still appears on the profile.

## Data plumbing

No API or DB change. `app/dia-thu/[id]/page.tsx` already constructs `totalsRow` from either `getSeasonLeaderboard` rows (which carry `gender`) or `getPlayer(id)` (which also carries `gender`). The new `SeasonTotals.gender` field is satisfied without further changes.

## Tests

This is a UI-only change with two text/color outcomes per surface. Existing test suite has no leaderboard or player profile render tests, and adding them solely for label/color swaps yields brittle snapshots with low value. Skip new tests for this change.

The `lib/gender.ts` helpers are pure two-line functions; tests would just restate the implementation. Skip.

If a regression appears later, add targeted assertions then.

## Out of scope

- All other surfaces that show role (RosterEditor, MatchOverview, admin player edit, leaderboard tooltips) keep role display unchanged.
- No gender-coded backgrounds, only text color.
- No accessibility (a11y) audit beyond inheriting existing contrast — both `text-ink-700` and `text-red-600` clear WCAG AA on white and on the green-500 profile header bg.
- No internationalization layer for `Nam` / `Nữ`. Vietnamese UI strings are inlined throughout this codebase; this change matches the existing pattern.
