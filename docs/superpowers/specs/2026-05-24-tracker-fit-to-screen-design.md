# Tracker — fit-to-screen layout

**Date:** 2026-05-24
**Status:** approved
**Owner:** Thang Do

## Problem

The live event tracker currently scrolls vertically on phones during active scorekeeping. The scorekeeper must thumb-scroll to reach the action bar or the second team's tiles, costing time at the highest-pressure moment of the app. The sticky `AdminTopBar` (logo + "ADMIN · PORTAL" subtitle, ~64px) carries no tracker-relevant information yet eats vertical budget on every phase.

Goal: every fit-critical tracker screen renders inside the viewport with no scroll on the target device class. Idle / post-goal screens can scroll — they are not the hot path.

## Scope

| Phase | Fit-to-screen? | Notes |
|---|---|---|
| IDLE | No | Allowed to scroll. History list grows over time. |
| LINE_SELECT | **Yes** | Dual roster picker + action row must fit. |
| ACTIVE_POINT | **Yes** | Two team grids + action bar + chain controls must fit. |
| REVIEW_POINT | No | Already small; allowed to scroll. |

The `AdminTopBar` is removed across the entire tracker route — not phase-conditional. `AdminBottomNav` stays (mobile only) so the scorekeeper can escape the tracker without a custom button.

## Target device

- Minimum viewport: **780px tall**, modern phone, PWA standalone install (no browser chrome).
- Maximum roster per team: **7**.
- Tablet / desktop (≥768px) inherit the same layout — no separate breakpoint work.

## Decisions (locked)

1. **Drop `AdminTopBar` on tracker routes.** Approach: add `hideTopBar` prop to `AdminShell`. Tracker page passes it. Smallest blast radius; non-tracker admin pages untouched.
2. **`ACTIVE_POINT` tile sizing:** flex-grow column. Tile rows distribute remaining height evenly. Always edge-to-edge; bigger taps when the line is short, normal taps when long.
3. **`LINE_SELECT` layout:** stacked vertical, 2-col grid per team (current visual pattern). Both grids `flex-1` so they share leftover height 50/50.
4. **IDLE / REVIEW_POINT untouched** — top-bar removal alone improves them; no other layout changes.

## Architecture

### Chrome (AdminShell)

`components/admin/AdminShell.tsx` gains:

```tsx
export function AdminShell({ children, hideTopBar = false }: {
  children: React.ReactNode;
  hideTopBar?: boolean;
})
```

When `hideTopBar` is set:
- `<AdminTopBar>` not rendered.
- Root container swaps `min-h-screen flex flex-col bg-paper` for `h-screen flex flex-col overflow-hidden bg-paper`. Outer document scroll is locked.
- Content wrapper keeps `flex-1 min-h-0 pb-20 lg:pb-0`. The `pb-20` reserves 80px under the fixed bottom nav on mobile; on `lg+` no bottom nav, no padding.

When `hideTopBar` is false (default), behavior is unchanged.

`app/admin/tran-dau/[matchId]/track/page.tsx` is the only caller that opts in:

```tsx
return (
  <AdminShell hideTopBar>
    <Tracker initial={initial} />
  </AdminShell>
);
```

### Phase view sizing primitives

Both `LINE_SELECT` and `ACTIVE_POINT` use the same outer shell:

```tsx
<div className="flex h-full flex-col gap-3 overflow-hidden px-4 py-5">
  {/* phase content */}
</div>
```

- `h-full` consumes the `AdminShell` content-wrapper `flex-1` exactly.
- `overflow-hidden` prevents accidental scroll if a child mis-measures.
- `gap-3` + `px-4 py-5` match the rest of the tracker's spacing rhythm.

**Sizing rule per child:**
- Fixed-height widgets (ScoreHeader, headers, button rows, ChainSubtitle, ActionBar, summary card) → `flex-shrink-0`, natural height.
- Stretchable widgets (team tile grids) → `flex-1 min-h-0` wrapper; the inner CSS Grid uses `grid-auto-rows: minmax(0, 1fr)` so rows distribute evenly.

Tile button gets `flex items-center justify-center` so labels vertically center as row height varies.

### Per-phase layout

#### LINE_SELECT (top → bottom)

```
ScoreHeader                                      shrink-0  ~60
TURTLE header row (label + "↻ Y hệt điểm trước")  shrink-0  ~24
LineGrid green (2-col, grid-auto-rows: 1fr)       flex-1
DRAGON header row                                shrink-0  ~24
LineGrid red (2-col, grid-auto-rows: 1fr)         flex-1
[Huỷ] [Vào sân (n · m)]                           shrink-0  ~50
```

At 7v7 → 4 rows × ~36px each, fits comfortably. At 4v4 → 2 rows × ~72px, bigger taps.

#### ACTIVE_POINT (top → bottom)

```
ScoreHeader                                      shrink-0  ~60
TileGrid green (2-col, flex-grow rows)            flex-1
Controls block:                                  shrink-0  ~110
  ChainSubtitle (1 line)
  ActionBar (5 buttons)
  Undo / Back / Cancel row (conditional)
TileGrid red (2-col, flex-grow rows)              flex-1
```

The existing `min-h-[calc(100dvh-160px)]` on `ActivePoint.tsx` is removed — superseded by the parent's `h-full`.

`SubPicker` (long-press) replaces the entire phase view temporarily. Wrap it in the same shell + `overflow-y-auto`, since the bench can be large (whole roster minus current line). Scroll is permitted on that sub-screen only.

#### IDLE / REVIEW_POINT

Layout unchanged from current implementation. Both will inherit the visual win of the top-bar removal (more room for content) but otherwise stay as-is.

## Files changed

| File | Change |
|---|---|
| `components/admin/AdminShell.tsx` | Add `hideTopBar` prop; swap root classes when set; skip `<AdminTopBar>` render. |
| `app/admin/tran-dau/[matchId]/track/page.tsx` | Pass `hideTopBar` to `<AdminShell>`. |
| `app/admin/tran-dau/[matchId]/track/Tracker.tsx` | LINE_SELECT branch: wrap in fit-to-screen shell; both `<LineGrid>` blocks get `flex-1 min-h-0` + `grid-auto-rows: minmax(0,1fr)`. IDLE / REVIEW_POINT branches unchanged. |
| `app/admin/tran-dau/[matchId]/track/ActivePoint.tsx` | Replace `min-h-[calc(100dvh-160px)]` with `h-full`. Both `<TileGrid>` wrappers receive `flex-1 min-h-0`. Inner `flex flex-col justify-between` between the team grids holds the controls block (`flex-shrink-0`). |
| `components/tracker/TileGrid.tsx` | Outer grid keeps `grid grid-cols-2 gap-2`; add `h-full [grid-auto-rows:minmax(0,1fr)]` so rows fill parent. Tile button: add `flex items-center justify-center` for vertical centering. |

No changes to state machine, IDB, outbox, chain reducer, or sub semantics.

## Testing

### Manual smoke (PWA standalone, iPhone 12 / Pixel 6, dev tools mobile sim)

1. Open tracker → no top bar visible. Logo + "ADMIN · PORTAL" gone. Bottom nav still visible on mobile.
2. LINE_SELECT at 7v7: no scrollbar, both grids fully visible, buttons reachable.
3. LINE_SELECT at 4v4: tiles grow taller, no empty void below.
4. ACTIVE_POINT 5v5: ScoreHeader + green tiles + controls + red tiles all visible.
5. ACTIVE_POINT mid-point sub: long-press → SubPicker replaces grid (own scroll is OK); cancel → return to same layout, no jump.
6. Browser chrome appearance / rotation: `dvh` units adjust; layout reflows without scroll.
7. IDLE with ~20 history rows: still scrolls.
8. REVIEW_POINT after a goal: same look as before, just no top bar above.

### Automated

- Existing `Tracker.test.tsx` + `ActivePoint.test.tsx` should still pass (logic untouched, only Tailwind classes change).
- Snapshot tests (if any) need regeneration after class changes.
- Add a render test that asserts `<AdminTopBar>` is absent on the tracker route — query for the `ADMIN · PORTAL` text and expect null.

## Out of scope

- IDLE / REVIEW_POINT redesign.
- Tablet-specific (`≥768px lg+`) polish — inherits via same classes.
- A confirmation dialog for accidental bottom-nav tap mid-point. Separate concern.
- Top-bar removal on non-tracker admin pages.
- PWA install affordance / "add to home screen" UX.

## References

- Existing tracker overhaul spec: `docs/superpowers/specs/2026-05-24-tracker-ux-overhaul-design.md`
- Implementation plan (parent feature): `docs/superpowers/plans/2026-05-24-tracker-ux-overhaul.md`
