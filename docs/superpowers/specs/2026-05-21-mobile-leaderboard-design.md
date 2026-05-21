# Mobile leaderboard redesign

**Date:** 2026-05-21
**Status:** Approved, awaiting implementation plan
**Touches:** `components/Leaderboard.tsx`

## Problem

The home leaderboard is broken on mobile (<768px). Its desktop two-pane architecture (left pane: rank/±/name/score; right pane: nine stat columns with `overflow-x-auto` and bidirectional scroll-sync) forces horizontal scrolling on narrow viewports and crams the left pane into the remaining width. The sticky header further wastes vertical space.

## Goals

1. Mobile (<768px) renders the leaderboard at full container width with a flat, single-row layout — no horizontal scroll, no nested scroll containers, no sticky header.
2. Mobile shows a reduced column set: rank, rank-change indicator, player name, score, G, A, B.
3. Home page sections (King/Queen, Top thống kê, Top PP) stack below the leaderboard on mobile. Already true today via the parent `md:grid-cols-[1fr_360px]` collapse; no change needed.
4. Sorting is removed entirely from both mobile and desktop. The leaderboard always renders in canonical Score order.
5. Desktop (≥768px) layout otherwise unchanged: two-pane structure preserved, scroll-sync preserved, sticky header preserved, info tooltips/modals preserved.

## Non-goals

- Changing the column set on desktop.
- Changing the home-page aside (King/Queen / Top thống kê / Top PP) — these already stack correctly on mobile via the parent grid.
- Changing any admin list surface.
- Persisting sort state (none existed; no migration).
- Adding tablet-specific breakpoints (project already two-tier mobile/desktop at 768px).
- Modifying `lib/leaderboard.ts:sortLeaderboard` — its canonical order is reused as-is.

## Design

### Architecture: branched render in one component

`components/Leaderboard.tsx` keeps one default-exported component. Inside, two sibling render trees:

- Mobile tree: `flex flex-col md:hidden` — flat single-grid layout.
- Desktop tree: `hidden md:flex` — existing two-pane layout, minus sort.

Same upstream data (`rows`, `season` props), same derived `ranked` array (always Score-sorted via `sortLeaderboard`). Each tree renders its own header + body markup. No new shared sub-component beyond a small `MobileColHeader` helper.

This was chosen over the alternative of keeping two panes everywhere and only hiding the right pane on mobile, because:

- The mobile spec has no scrollable companion, so the scroll-sync `useEffect` and `bodyLeftPaneRef` measurement add no value on phones.
- The single-grid mobile layout is simpler to reason about than a left-pane that grows columns on mobile and shrinks them on desktop.
- Tailwind `hidden md:flex` / `flex md:hidden` cleanly separates the two surfaces; refs in the desktop tree are null when unmounted, and the existing `if (!h || !b) return` guard inside the scroll-sync effect handles that.

### Mobile layout (<768px)

Container: existing card chrome (`rounded-2xl border border-ink-200 bg-white shadow-[0_4px_0_var(--color-ink-900)]`).

Header band (green pill with season label + player count) stays as-is — it is responsive and reads fine on mobile.

Header row — **non-sticky**, height 36px:

```
gridTemplateColumns: '32px 28px minmax(0,1fr) auto 28px 28px 28px'
gap: 8px
padding: 0 16px
font: sans, 10px, font-extrabold, uppercase, tracking-wider, text-ink-500
```

| Slot | Content | Align |
|------|---------|-------|
| 1 | `#` | left |
| 2 | `±` (info modal trigger) | center |
| 3 | `ĐĨA THỦ` | left |
| 4 | `ĐIỂM` (info modal trigger → formula) | right |
| 5 | `G` (info modal trigger → description) | right |
| 6 | `A` (info modal trigger → description) | right |
| 7 | `B` (info modal trigger → description) | right |

Body row — height 56px, same grid template:

| Slot | Content |
|------|---------|
| 1 | `<RankChip rank={i+1} />` |
| 2 | `<RankMovement delta={lastRank - rank} showDelta={p.lastRank !== undefined} />` (reused from existing component) |
| 3 | Name (`font-sans text-sm font-bold truncate`) over role (`font-sans text-[10px] uppercase tracking-wider text-ink-500`), stacked with `gap-0.5` |
| 4 | Score (`font-num text-[20px] font-black italic tabular-nums`). Green-700 when rank === 1, else ink-900. Uses `formatScore(p.score)`. |
| 5 | `p.g` (`font-num text-[14px] font-bold tabular-nums text-ink-700`) |
| 6 | `p.a` (same style as G) |
| 7 | `p.b` (same style as G) |

Row background: `bg-green-050` when rank ≤ 3, else `bg-white`. Bottom border `border-b border-ink-100`. Whole row wrapped in `<Link href={/dia-thu/${player_id}}>` (matches existing pattern).

Footer band (`Dữ liệu cập nhật sau mỗi trận` / `Nhấn vào hàng → hồ sơ đĩa thủ`) stays as-is.

### Desktop layout (≥768px)

Existing two-pane structure is retained, with the following removals (sort-removal scope):

- `useState<ColKey>('score')` is deleted.
- `setSortKey` callbacks are removed from `ScoreColHeader` and `ColHeader` invocations.
- The `sorted` local (`sortKey === 'score' ? ranked : [...].sort(...)`) collapses to just `ranked`.
- `active` prop on `ScoreColHeader` / `ColHeader` is removed; both become info-surface-only.
- The active-column body cell highlight (`text-[17px] font-black italic text-green-700`) is removed; all stat cells render with the uniform `text-[15px] font-bold text-ink-700` styling.
- Sort-direction `▼` glyphs are removed from headers.

Preserved on desktop:

- Sticky header (`sticky top-[68px] z-[5]`).
- Scroll-sync between header right pane and body right pane.
- Left-pane width measurement (`bodyLeftPaneRef` + `ResizeObserver`).
- All info tooltips (`useInfoTooltip` desktop hover panel and `MobileInfoModal` — the latter is unreachable from the desktop branch but the shared hook returns both).

### Header interaction model

All column headers across both branches become info-only:

- Desktop ≥768px: mouse hover shows the existing fixed-position tooltip panel. The header button stays as a `<button>` for keyboard focus + screen-reader semantics but its click handler is removed — clicks are no-ops.
- Mobile <768px: tap opens `MobileInfoModal` with the column's name + description (or `<ScoreFormula />` for the score column, or the rank-change description for `±`).

`useInfoTooltip` hook stays unchanged. `ScoreColHeader` and `ColHeader` lose their `active` prop and `onClick` (sort) wiring — they become pure info surfaces. `MovementColHeader` never had sort behavior; it stays as-is. A new tiny helper `MobileColHeader({ label, modalTitle, body })` reduces boilerplate at the mobile header's seven call sites — it wraps a button + the modal-only branch of `useInfoTooltip`.

### State summary after redesign

```ts
// removed
const [sortKey, setSortKey] = useState<ColKey>('score');

// kept (desktop only — refs are null when desktop tree unmounted)
const headerScrollRef = useRef<HTMLDivElement>(null);
const bodyScrollRef = useRef<HTMLDivElement>(null);
const bodyLeftPaneRef = useRef<HTMLDivElement>(null);
const [leftPaneWidth, setLeftPaneWidth] = useState<number | null>(null);

// kept (per-header, both branches)
useInfoTooltip()
```

The two `useEffect`s (scroll-sync + left-pane measurement) keep their existing `if (!ref) return` guards; they no-op on the mobile viewport because the desktop tree isn't mounted.

### Risks

- Sort removal is user-visible. Confirmed in brainstorming that this is intentional and applies to both viewports — the desktop layout otherwise stays exactly as it is.
- Mobile column widths (28px for G/A/B) are tight. Stats max two digits in practice for a 5-week season; if a player hits 100+ in some stat, the cell would clip. Acceptable for current league scale; revisit if needed.
- The mobile header is non-sticky by design. Long leaderboards will scroll the header out of view on phones; users orient by row content (rank chip + score size) rather than header labels.

## Out-of-scope considerations

- `app/page.tsx` is untouched. The `md:grid-cols-[1fr_360px]` parent grid already collapses to single-column on mobile, so `<Leaderboard>` followed by `<aside>` (KingQueen → TopStats → TopPP) already stack correctly.
- `BottomTabBar` and `NavBar` are unchanged.
- No new vitest tests are added — the redesign is presentation-only and the underlying `sortLeaderboard` logic is untouched.

## Manual verification

After implementation:

1. Load `/` at mobile viewport (<768px, e.g. 390×844). Confirm leaderboard fills card width, single grid row per player, no horizontal scroll, header not sticky.
2. Tap each mobile header (`±`, `ĐIỂM`, `G`, `A`, `B`). Each opens its `MobileInfoModal`.
3. Scroll leaderboard body; header scrolls with it (non-sticky).
4. Resize to ≥768px. Two-pane layout returns. Sticky header pins to `top-[68px]`. Scroll-sync still works between header and body right panes.
5. Hover desktop column headers. Info tooltip appears. Click does nothing (no sort).
6. Confirm canonical row order matches `sortLeaderboard` output on both viewports.
