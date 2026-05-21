# Mobile Leaderboard Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the broken mobile leaderboard with a flat single-grid layout, drop sort from both viewports, keep desktop two-pane otherwise unchanged.

**Architecture:** Single component, two branched render trees inside `Leaderboard.tsx` (`hidden md:flex` for desktop, `flex md:hidden` for mobile). Same upstream `ranked` array (always canonical Score order). Mobile shows rank/±/name/score/G/A/B in one flat grid; desktop keeps two-pane scroll-sync but loses sort state and active-column styling.

**Tech Stack:** Next.js 16, React 19, Tailwind v4. No new deps, no test additions (presentation-only).

**Spec:** `docs/superpowers/specs/2026-05-21-mobile-leaderboard-design.md`

---

## File Structure

Single file modified — `components/Leaderboard.tsx`.

- All helpers (`useInfoTooltip`, `MobileInfoModal`, `RankMovement`, `MovementColHeader`, `ScoreColHeader`, `ColHeader`) stay co-located. They are private to this file. Splitting would add ceremony without payoff (no external consumers).
- One new private helper `MobileColHeader` is added to reduce boilerplate at the seven mobile header call sites.
- No changes to `app/page.tsx`, `lib/leaderboard.ts`, `lib/scoring.ts`, or any test file.

Per-task scope:

| Task | What changes |
|------|--------------|
| 1 | Strip sort state + active-column wiring from desktop branch |
| 2 | Add `MobileColHeader` private helper |
| 3 | Build mobile header + body render tree |
| 4 | Add viewport branching (`hidden md:flex` / `flex md:hidden`) wrapping the two trees |
| 5 | Manual smoke + final commit if any cleanup is needed |

---

## Task 1: Remove sort from desktop branch

**Files:**
- Modify: `components/Leaderboard.tsx`

Goal: kill `sortKey` state and all sort-related UI before adding the mobile branch. Desktop visually identical except no `▼` indicator, no active-column highlight in body cells.

- [ ] **Step 1: Verify baseline — type check + tests pass**

Run:
```bash
npx tsc --noEmit
npm test
```
Expected: both succeed. Captures known-good starting state.

- [ ] **Step 2: Delete sort state and replace sorted-array derivation**

Open `components/Leaderboard.tsx`. Find the `Leaderboard` component body. Delete:

```typescript
const [sortKey, setSortKey] = useState<ColKey>('score');
```

Find:

```typescript
const sorted = sortKey === 'score'
  ? ranked
  : [...ranked].sort((a, b) => (b[sortKey as keyof RankedEntry] as number) - (a[sortKey as keyof RankedEntry] as number));
```

Replace with:

```typescript
const sorted = ranked;
```

Also delete the now-unused `ColKey` type at the top of the file:

```typescript
type ColKey = (typeof COLS)[number]['key'] | 'score';
```

`useState` import will no longer be referenced by sort. Leave the React imports as `useEffect, useRef, useState` since `useState` is still used by `leftPaneWidth`.

- [ ] **Step 3: Strip `active` + `onClick` from `ScoreColHeader`**

Find the current `ScoreColHeader` signature and call site. Update the signature:

```typescript
function ScoreColHeader() {
  const tip = useInfoTooltip();
  function handleClick(e: React.MouseEvent) {
    if (isDesktopViewport()) return;
    e.stopPropagation();
    tip.openMobile(e);
  }
  return (
    <div ref={tip.ref} className="relative flex items-center justify-end" onMouseEnter={tip.show} onMouseLeave={tip.hide}>
      <button onClick={handleClick} className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-dashed border-ink-500 bg-transparent px-2 py-1 font-sans text-[10px] font-black tracking-wider text-ink-900">
        ĐIỂM
      </button>
      {tip.coords && (
        <div className={TIP_PANEL} style={{ top: tip.coords.top, right: tip.coords.right }}>
          <div className="absolute -top-2 right-5 h-3 w-3 rotate-45 border-l-2 border-t-2 border-ink-900 bg-white" />
          <ScoreFormula />
        </div>
      )}
      {tip.mobileOpen && (
        <MobileInfoModal title="Công thức điểm" onClose={tip.closeMobile}>
          <ScoreFormula />
        </MobileInfoModal>
      )}
    </div>
  );
}
```

Update the call site in the header markup from:

```typescript
<ScoreColHeader active={sortKey === 'score'} onClick={() => setSortKey('score')} />
```

To:

```typescript
<ScoreColHeader />
```

- [ ] **Step 4: Strip `active` + `onClick` from `ColHeader`**

Update the signature:

```typescript
function ColHeader({ col }: { col: (typeof COLS)[number] }) {
  const tip = useInfoTooltip();
  function handleClick(e: React.MouseEvent) {
    if (isDesktopViewport()) return;
    e.stopPropagation();
    tip.openMobile(e);
  }
  return (
    <div ref={tip.ref} className="relative flex items-center justify-end" onMouseEnter={tip.show} onMouseLeave={tip.hide}>
      <button onClick={handleClick} aria-label={col.name} className="flex cursor-pointer items-center justify-end gap-1 rounded bg-transparent px-1.5 py-1 text-right font-sans text-[10px] font-extrabold tracking-wider text-ink-500">
        {col.label}
      </button>
      {tip.coords && (
        <div className={TIP_PANEL} style={{ top: tip.coords.top, right: tip.coords.right }}>
          <span className="absolute -top-2 right-3.5 h-3 w-3 rotate-45 border-l-2 border-t-2 border-ink-900 bg-white" />
          <div className="font-sans text-[11px] font-black uppercase tracking-wider text-ink-900">{col.name}</div>
          <div className="mt-1 font-sans text-[11px] font-medium leading-snug text-ink-700">{col.desc}</div>
        </div>
      )}
      {tip.mobileOpen && (
        <MobileInfoModal title={col.name} onClose={tip.closeMobile}>
          <div className="font-sans text-[13px] font-medium leading-snug text-ink-700">{col.desc}</div>
        </MobileInfoModal>
      )}
    </div>
  );
}
```

Update the call site loop. Find:

```typescript
{COLS.map(c => (
  <ColHeader key={c.key} col={c} active={sortKey === c.key} onClick={() => setSortKey(c.key as ColKey)} />
))}
```

Replace with:

```typescript
{COLS.map(c => (
  <ColHeader key={c.key} col={c} />
))}
```

- [ ] **Step 5: Flatten body-cell stat styling**

Find the body right-pane stat cell render block:

```typescript
{COLS.map(c => {
  const v = (p as unknown as Record<string, number>)[c.key] ?? 0;
  const active = sortKey === c.key;
  return (
    <div
      key={c.key}
      className={`text-right font-num tabular-nums ${active ? 'text-[17px] font-black italic text-green-700' : 'text-[15px] font-bold text-ink-700'}`}
    >{v}</div>
  );
})}
```

Replace with:

```typescript
{COLS.map(c => {
  const v = (p as unknown as Record<string, number>)[c.key] ?? 0;
  return (
    <div
      key={c.key}
      className="text-right font-num text-[15px] font-bold tabular-nums text-ink-700"
    >{v}</div>
  );
})}
```

- [ ] **Step 6: Type check + lint + tests pass**

Run:
```bash
npx tsc --noEmit
npx eslint components/Leaderboard.tsx
npm test
```
Expected: all three succeed with no errors. If TS complains about unused `ColKey` or `setSortKey` references, ensure all sort-related code is fully gone.

- [ ] **Step 7: Commit**

```bash
git add components/Leaderboard.tsx
git -c commit.gpgsign=false commit -m "refactor(leaderboard): remove column sorting

Sort state and active-column highlight are gone from both header and
body. Headers stay as info-tooltip surfaces; the list always renders in
canonical Score order via sortLeaderboard."
```

---

## Task 2: Add `MobileColHeader` private helper

**Files:**
- Modify: `components/Leaderboard.tsx`

Goal: introduce a small wrapper to share the modal-only header pattern across the seven mobile header slots without duplicating eight lines per header.

- [ ] **Step 1: Add `MobileColHeader` definition**

After the existing `ColHeader` function in `components/Leaderboard.tsx`, append:

```typescript
function MobileColHeader({
  label,
  align,
  modalTitle,
  modalBody,
}: {
  label: React.ReactNode;
  align: 'left' | 'center' | 'right';
  modalTitle: string;
  modalBody: React.ReactNode;
}) {
  const tip = useInfoTooltip();
  function handleClick(e: React.MouseEvent) {
    e.stopPropagation();
    tip.openMobile(e);
  }
  const justify = align === 'left' ? 'justify-start' : align === 'center' ? 'justify-center' : 'justify-end';
  const textAlign = align === 'left' ? 'text-left' : align === 'center' ? 'text-center' : 'text-right';
  return (
    <div className={`flex items-center ${justify}`}>
      <button
        type="button"
        onClick={handleClick}
        aria-label={modalTitle}
        className={`cursor-pointer border-0 bg-transparent p-0 font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-500 outline-none ${textAlign}`}
      >
        {label}
      </button>
      {tip.mobileOpen && (
        <MobileInfoModal title={modalTitle} onClose={tip.closeMobile}>
          {modalBody}
        </MobileInfoModal>
      )}
    </div>
  );
}
```

Notes:
- Skips the desktop hover tooltip path entirely — this helper is only mounted inside the mobile branch (`md:hidden`), so desktop hover styles aren't reachable.
- Reuses the existing `useInfoTooltip` hook and `MobileInfoModal` component.

- [ ] **Step 2: Type check**

Run:
```bash
npx tsc --noEmit
```
Expected: passes.

- [ ] **Step 3: Commit**

```bash
git add components/Leaderboard.tsx
git -c commit.gpgsign=false commit -m "feat(leaderboard): add MobileColHeader helper

Small wrapper for mobile header cells — renders a tap-to-open info modal
button. Used by the upcoming mobile branch."
```

---

## Task 3: Build mobile header + body render tree

**Files:**
- Modify: `components/Leaderboard.tsx`

Goal: add the mobile branch markup inside `Leaderboard` *before* wiring up viewport branching. Tree renders unconditionally for now so it can be visually inspected; Task 4 hides it behind `md:hidden`.

- [ ] **Step 1: Add mobile branch JSX after the existing footer band**

Find the closing `</section>` of the `Leaderboard` component. Before that closing tag, find the existing footer:

```typescript
<div className="flex flex-col items-start justify-between gap-1 bg-green-050 px-5 py-3.5 font-sans text-xs font-medium text-ink-500 md:flex-row md:items-center md:px-6">
  <span>Dữ liệu cập nhật sau mỗi trận</span>
  <span>Nhấn vào hàng → hồ sơ đĩa thủ</span>
</div>
```

This footer stays. Above the existing header band (sticky desktop header `<div className="sticky top-[68px] ...">`) and the desktop body (`<div className="flex">`), we will insert mobile markup in Task 4. For this task, just **prepare** the mobile JSX as a top-level constant inside the component, right before the `return`:

```typescript
const mobileCols = '32px 28px minmax(0,1fr) auto 28px 28px 28px';

const mobileHeader = (
  <div className="border-b border-ink-200 bg-green-050">
    <div className="grid items-center gap-2 px-4" style={{ gridTemplateColumns: mobileCols, height: 36 }}>
      <div className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-500">#</div>
      <MobileColHeader
        label="±"
        align="center"
        modalTitle="Thay đổi hạng"
        modalBody={<div className="font-sans text-[13px] font-medium leading-snug text-ink-700">Mức thay đổi hạng so với tuần trước. ▲ = lên, ▼ = tụt, — = giữ nguyên hoặc chưa có dữ liệu tuần trước.</div>}
      />
      <div className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-500">Đĩa thủ</div>
      <MobileColHeader label="ĐIỂM" align="right" modalTitle="Công thức điểm" modalBody={<ScoreFormula />} />
      {(['g', 'a', 'b'] as const).map(key => {
        const col = COLS.find(c => c.key === key)!;
        return (
          <MobileColHeader
            key={key}
            label={col.label}
            align="right"
            modalTitle={col.name}
            modalBody={<div className="font-sans text-[13px] font-medium leading-snug text-ink-700">{col.desc}</div>}
          />
        );
      })}
    </div>
  </div>
);

const mobileBody = (
  <div>
    {sorted.map((p, i) => {
      const rank = i + 1;
      const delta = p.lastRank !== undefined ? p.lastRank - rank : 0;
      const rowBg = rank <= 3 ? 'bg-green-050' : 'bg-white';
      return (
        <Link key={p.player_id} href={`/dia-thu/${p.player_id}`} className="block no-underline">
          <div className={`grid cursor-pointer items-center gap-2 border-b border-ink-100 px-4 ${rowBg}`} style={{ gridTemplateColumns: mobileCols, height: 56 }}>
            <div><RankChip rank={rank} /></div>
            <RankMovement delta={delta} showDelta={p.lastRank !== undefined} />
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="truncate font-sans text-sm font-bold tracking-tight text-ink-900">{p.name}</span>
              <span className="font-sans text-[10px] font-bold uppercase tracking-wider text-ink-500">{p.role}</span>
            </div>
            <div className={`text-right font-num text-[20px] font-black italic leading-none tabular-nums ${rank === 1 ? 'text-green-700' : 'text-ink-900'}`}>{formatScore(p.score)}</div>
            <div className="text-right font-num text-[14px] font-bold tabular-nums text-ink-700">{p.g}</div>
            <div className="text-right font-num text-[14px] font-bold tabular-nums text-ink-700">{p.a}</div>
            <div className="text-right font-num text-[14px] font-bold tabular-nums text-ink-700">{p.b}</div>
          </div>
        </Link>
      );
    })}
  </div>
);
```

This task only defines the JSX constants. They are NOT yet rendered — Task 4 places them in the return tree and adds the viewport branching.

- [ ] **Step 2: Type check**

Run:
```bash
npx tsc --noEmit
```
Expected: passes. Unused-variable warning is OK at this point because Task 4 wires them in immediately.

- [ ] **Step 3: Commit**

```bash
git add components/Leaderboard.tsx
git -c commit.gpgsign=false commit -m "feat(leaderboard): prepare mobile header + body JSX

Defines mobileHeader and mobileBody trees inside the Leaderboard
component but does not yet render them. Wired up in next commit."
```

---

## Task 4: Wire viewport branching

**Files:**
- Modify: `components/Leaderboard.tsx`

Goal: render the mobile tree below 768px and the existing desktop tree at 768px+. Make mobile header non-sticky; keep desktop sticky.

- [ ] **Step 1: Wrap desktop header + body in `hidden md:flex`/`md:block` containers and inject mobile branch**

Find the sticky desktop header block:

```typescript
<div className="sticky top-[68px] z-[5] flex border-b border-ink-200 bg-green-050">
  ...
</div>
```

Wrap it so it only renders on desktop. Replace its outer `className` with:

```typescript
<div className="sticky top-[68px] z-[5] hidden border-b border-ink-200 bg-green-050 md:flex">
  ...
</div>
```

Find the body block (the one containing `bodyLeftPaneRef` and `bodyScrollRef`):

```typescript
<div className="flex">
  <div ref={bodyLeftPaneRef} ...>...</div>
  <div ref={bodyScrollRef} ...>...</div>
</div>
```

Replace its outer `className` with:

```typescript
<div className="hidden md:flex">
  <div ref={bodyLeftPaneRef} ...>...</div>
  <div ref={bodyScrollRef} ...>...</div>
</div>
```

Inject the mobile branch immediately after the green title band (`<div className="flex items-end justify-between ... bg-green-500 ...">`) and before the desktop sticky header. Add:

```typescript
<div className="md:hidden">
  {mobileHeader}
  {mobileBody}
</div>
```

The final render order inside `<section>`:

1. Green title band (responsive, shared)
2. Mobile branch (`md:hidden`) — header + body
3. Desktop sticky header (`hidden md:flex`)
4. Desktop body (`hidden md:flex`)
5. Footer band (responsive, shared)

- [ ] **Step 2: Type check + lint + tests pass**

Run:
```bash
npx tsc --noEmit
npx eslint components/Leaderboard.tsx
npm test
```
Expected: all succeed.

- [ ] **Step 3: Build**

Run:
```bash
npm run build
```
Expected: build succeeds with no warnings related to `Leaderboard.tsx`.

- [ ] **Step 4: Commit**

```bash
git add components/Leaderboard.tsx
git -c commit.gpgsign=false commit -m "feat(leaderboard): render mobile branch below md breakpoint

Mobile (<768px) shows a flat single-grid layout — rank, ±, name, score,
G, A, B — with no horizontal scroll and a non-sticky header. Desktop
keeps the existing two-pane structure with sticky header.

Closes the mobile-broken layout reported in the spec
2026-05-21-mobile-leaderboard-design.md."
```

---

## Task 5: Manual verification + polish

**Files:** none unless polish is needed

Goal: confirm both viewports behave per spec.

- [ ] **Step 1: Start dev server**

Run:
```bash
npm run dev
```
Wait for `Ready` log line.

- [ ] **Step 2: Mobile smoke (DevTools responsive mode, 390×844)**

Open `http://localhost:3000` at 390×844:
- Leaderboard fills card width — no overflow, no horizontal scrollbar.
- One row per player, height ~56px, with: rank chip, ± indicator (▲/▼/—), name + role, score, G, A, B values.
- Header row visible at top of card, non-sticky (scrolls out of view when you scroll the page).
- Tap `±` header → modal "Thay đổi hạng" opens with description text.
- Tap `ĐIỂM` header → modal "Công thức điểm" opens with `<ScoreFormula />`.
- Tap `G`, `A`, `B` headers → each opens its description modal.
- Tap any row → navigates to `/dia-thu/<player_id>`.
- Below the leaderboard, KingQueen / Top thống kê / Top PP stack vertically.

- [ ] **Step 3: Desktop smoke (DevTools, 1280×800)**

- Two-pane layout: left pane shows rank/±/name/score, right pane shows all nine stat columns.
- Header pins to `top: 68px` (sticky) when scrolling.
- Hover any column header → tooltip panel appears.
- Click any column header → nothing happens (no sort).
- No `▼` glyph or yellow-on-black active style anywhere on headers.
- All body stat cells render in uniform `text-[15px] font-bold` style.
- Right pane scrolls horizontally if content overflows; scroll-sync between header and body still works.

- [ ] **Step 4: Boundary smoke (767px and 768px)**

Resize to 767px — mobile branch visible, desktop hidden. Resize to 768px — desktop branch visible, mobile hidden. No flash of both branches.

- [ ] **Step 5: If any issue surfaces, fix inline and commit**

If a fix is needed, use a focused commit:
```bash
git add components/Leaderboard.tsx
git -c commit.gpgsign=false commit -m "fix(leaderboard): <one-line description>"
```

If everything passes, no additional commit needed.

- [ ] **Step 6: Stop dev server**

Ctrl-C the running `npm run dev`.

---

## Self-Review Notes

- **Spec coverage:** Goals 1–5 from the spec are all covered:
  - Goal 1 (full-width mobile, no scroll, no sticky) → Tasks 3 + 4.
  - Goal 2 (reduced column set) → Task 3 mobile body.
  - Goal 3 (home page stacking) → No task needed; parent grid already handles it (noted in spec non-goals).
  - Goal 4 (sort removal both viewports) → Task 1.
  - Goal 5 (desktop unchanged otherwise) → Tasks 1 + 4 preserve sticky header, scroll-sync, info tooltips.
- **Placeholder scan:** No TBDs, no "handle edge cases", no "similar to". Each code step ships complete JSX/TS.
- **Type consistency:** `MobileColHeader` props (`label`, `align`, `modalTitle`, `modalBody`) match call sites in Task 3. `mobileCols` shared between mobile header and mobile body. `sorted` variable is the canonical `ranked` array post-Task 1, used identically across desktop and mobile bodies.
