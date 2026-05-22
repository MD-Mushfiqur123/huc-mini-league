# Sparkline split-fill at zero baseline

Date: 2026-05-22
Surface: `/dia-thu/[id]` (player profile) — weekly score chart under heading "Điểm hàng tuần".

## Problem

`Sparkline` in `components/PlayerProfile.tsx` currently paints a single light-green polygon between the score curve and the zero baseline. When a player has a negative week (curve dips below zero), that sub-zero region is unfilled — only the dot stroke turns red. Visual asymmetry: positive contribution highlighted, negative contribution invisible.

## Goal

Paint above-zero region (between curve and zero) green; paint below-zero region (between curve and zero) red. Line stroke colour also splits at zero — green above, red below — matching the existing dot stroke convention.

Chosen interpretation: split at **zero baseline** (financial-chart pattern). Not split at curve itself.

## Out of scope

- Sparklines on any surface other than player profile (none exist).
- Animation on fill colour change.
- Tooltip / hover behaviour (none currently).
- Configurable thresholds (zero is the only split point).

## Render structure

Inside the existing `<svg viewBox="0 0 800 128">`:

1. `<defs>` block holding two `<clipPath>`:
   - `clipAbove-{uid}` → `<rect x="0" y="0" width={W} height={zeroY} />`
   - `clipBelow-{uid}` → `<rect x="0" y={zeroY} width={W} height={H - zeroY} />`

   `{uid}` = `React.useId()` to guarantee uniqueness if multiple sparklines ever mount on one page.

2. Zero baseline `<line>` — unchanged: `stroke="var(--color-ink-200)"`.

3. **Two fill paths**, both using the existing closed polygon `d` (`${d} L ${last.x} ${zeroY} L ${first.x} ${zeroY} Z`):
   - `fill="rgba(116,187,1,0.18)"` + `clipPath="url(#clipAbove-{uid})"`
   - `fill="rgba(239,68,68,0.18)"` + `clipPath="url(#clipBelow-{uid})"`

4. **Two stroke paths**, both using the open line `d` (`M … L … L …`):
   - `stroke="var(--color-green-700)"` + `clipPath="url(#clipAbove-{uid})"`
   - `stroke="var(--color-red-500)"` + `clipPath="url(#clipBelow-{uid})"`
   - `strokeWidth="3"`, `strokeLinecap="round"`, `strokeLinejoin="round"`, `fill="none"` on both.

5. Dots + value labels + W-label text — unchanged.

## Why clipPath (not gradient or geometry split)

- **clipPath** chosen. Smallest diff. Same `d` string reused four times. SVG handles intra-segment crossing for free (line dipping from +3.5 to −0.5 splits visually exactly at zero with no math).
- **linearGradient with hard stop**: works for fill but doesn't extend cleanly to stroke (would need parallel gradient on stroke).
- **Compute split polygons**: requires finding zero-crossing X analytically per segment, building separate vertex arrays. More code, more test surface, no benefit over clip for this use case.

## Color tokens

| Use | Value |
|---|---|
| Green fill | `rgba(116,187,1,0.18)` (unchanged) |
| Green stroke | `var(--color-green-700)` (unchanged) |
| Red fill | `rgba(239,68,68,0.18)` (red-500 channels at 0.18 — matches green opacity) |
| Red stroke | `var(--color-red-500)` |

## Edge cases

| Case | Behaviour |
|---|---|
| All-positive series | `zeroY ≈ padTop + h` (bottom of chart). Below-clip rect height ≈ 0. Red invisible. Green fills entire area between curve and bottom edge. Matches current look. |
| All-negative series | `zeroY ≈ padTop` (top of chart). Above-clip rect height ≈ 0. Green invisible. Red fills entire area between curve and top edge. |
| Mixed (curve crosses zero between two adjacent points) | Both clips have non-zero height. Fill polygon spans full width; clip splits it at zeroY. Line stroke splits at same point. No geometry computation required. |
| Single point (`pts.length === 1`) | Existing branch centres point at `padX + w/2`. Closed polygon collapses to vertical line at midpoint. Clips still apply; visually nothing meaningful below or above depending on sign — acceptable degenerate. |
| `ymin === ymax === 0` (all zeros) | `range = 0.0001` floor in current code. `zeroY` close to mid; both clips have area but polygon degenerates to a flat line on zero. Negligible visual. Existing behaviour preserved. |

## Testing

Manual verification on `/dia-thu/[id]` for three player profiles:

1. Player with all-positive weekly scores → green-only chart.
2. Player with all-negative weekly scores → red-only chart.
3. Player with mixed (currently exists in seed) → green above zero, red below, with crossing rendered clean.

No automated test — `Sparkline` is a non-exported helper in `components/PlayerProfile.tsx`. Pure render function; correctness is visual.

## Files touched

- `components/PlayerProfile.tsx` — `Sparkline` function body only. No new imports beyond `React.useId` (already a `react` re-export, may need explicit `import { useId } from 'react'`).

## Acceptance

- All-positive sparkline visually unchanged from current.
- All-negative sparkline: red fill + red line throughout.
- Mixed sparkline: split fill + split line stroke at zero baseline. No gap or overlap at crossing.
- No console warnings, no clipPath id collision, no SVG validation errors.
