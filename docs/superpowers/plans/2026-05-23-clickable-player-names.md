# Clickable Player Names Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make player names on the public match-detail page navigate to that player's profile, matching the navigation pattern already used on the leaderboard and home page.

**Architecture:** Two surgical edits in `components/MatchOverview.tsx`. Wrap the MVP banner name span in `<Link>`. Wrap each TeamTable row `<div>` in `<Link>`. Both use `className="no-underline"` so the visual is identical to the existing leaderboard convention (plain text, cursor changes on hover).

**Tech Stack:** Next.js 16 `next/link`, React 19, Tailwind v4. No new dependencies, no test infrastructure changes.

**Spec:** `docs/superpowers/specs/2026-05-23-clickable-player-names-design.md`

---

## File Structure

| File | Action | Responsibility |
| --- | --- | --- |
| `components/MatchOverview.tsx` | Modify | Wraps MVP name + team-table rows in `<Link>` to `/dia-thu/[id]` |

No new files, no test files (spec calls out manual smoke only — pure markup change, no logic to assert).

---

### Task 1: Wrap MVP banner name and TeamTable rows in `<Link>`

**Files:**
- Modify: `components/MatchOverview.tsx`

- [ ] **Step 1: Add the `next/link` import**

Open `components/MatchOverview.tsx`. The top of the file currently reads:

```tsx
import { computeMatchScore, formatScore } from '@/lib/scoring';
import { deriveMatchMvp, type MatchPlayerRow } from '@/lib/mvp';
import { formatMatchdayDate } from '@/lib/date';
import { compareTiebreaker, type TiebreakerRow } from '@/lib/tiebreakers';
```

Add a new import line directly above the `@/lib/scoring` line:

```tsx
import Link from 'next/link';
import { computeMatchScore, formatScore } from '@/lib/scoring';
import { deriveMatchMvp, type MatchPlayerRow } from '@/lib/mvp';
import { formatMatchdayDate } from '@/lib/date';
import { compareTiebreaker, type TiebreakerRow } from '@/lib/tiebreakers';
```

- [ ] **Step 2: Wrap the MVP banner name in `<Link>`**

Locate the MVP block inside the header (currently lines 53-60). It looks like:

```tsx
{mvp && (
  <div className="mt-3 flex items-center gap-2.5">
    <span className="rounded bg-ink-900 px-2 py-0.5 font-sans text-[10px] font-black tracking-wider text-yellow-500">★ MVP</span>
    <span className="font-sans text-sm font-extrabold text-ink-900">
      {roster.find(r => r.player_id === mvp.player_id)?.name}
    </span>
  </div>
)}
```

Replace it with the version below. The `★ MVP` chip stays outside the link — it is a label, not a click target. Only the player's name becomes clickable.

```tsx
{mvp && (
  <div className="mt-3 flex items-center gap-2.5">
    <span className="rounded bg-ink-900 px-2 py-0.5 font-sans text-[10px] font-black tracking-wider text-yellow-500">★ MVP</span>
    <Link href={`/dia-thu/${mvp.player_id}`} className="no-underline">
      <span className="font-sans text-sm font-extrabold text-ink-900">
        {roster.find(r => r.player_id === mvp.player_id)?.name}
      </span>
    </Link>
  </div>
)}
```

- [ ] **Step 3: Wrap each TeamTable row in `<Link>`**

Locate the `.map(r => ...)` block inside the `TeamTable` component body (currently lines 129-138). It looks like:

```tsx
{enriched.map(r => (
  <div key={r.player_id} className={`grid items-center gap-1.5 border-b border-ink-100 px-4 py-2.5 ${r.player_id === mvpId ? 'bg-yellow-100' : 'bg-white'}`} style={{ gridTemplateColumns: '20px minmax(0,1fr) 60px 30px 30px 30px 30px 30px 30px 30px' }}>
    <span className="font-sans text-[11px] font-black text-ink-900">{r.player_id === mvpId ? '★' : ''}</span>
    <span className="font-sans text-[13px] font-bold text-ink-900">{r.name}</span>
    <span className="text-right font-num text-[15px] font-black italic tabular-nums text-green-700">{formatScore(r.score)}</span>
    {(['g','a','b','ta','d','stl','pp'] as const).map(k => (
      <span key={k} className="text-right font-num text-[13px] font-bold tabular-nums text-ink-700">{r[k]}</span>
    ))}
  </div>
))}
```

Replace it with:

```tsx
{enriched.map(r => (
  <Link key={r.player_id} href={`/dia-thu/${r.player_id}`} className="block no-underline">
    <div className={`grid cursor-pointer items-center gap-1.5 border-b border-ink-100 px-4 py-2.5 ${r.player_id === mvpId ? 'bg-yellow-100' : 'bg-white'}`} style={{ gridTemplateColumns: '20px minmax(0,1fr) 60px 30px 30px 30px 30px 30px 30px 30px' }}>
      <span className="font-sans text-[11px] font-black text-ink-900">{r.player_id === mvpId ? '★' : ''}</span>
      <span className="font-sans text-[13px] font-bold text-ink-900">{r.name}</span>
      <span className="text-right font-num text-[15px] font-black italic tabular-nums text-green-700">{formatScore(r.score)}</span>
      {(['g','a','b','ta','d','stl','pp'] as const).map(k => (
        <span key={k} className="text-right font-num text-[13px] font-bold tabular-nums text-ink-700">{r[k]}</span>
      ))}
    </div>
  </Link>
))}
```

Three changes from the original:
1. The outermost element is now `<Link>` instead of `<div>`.
2. The `key={r.player_id}` moves from the inner `<div>` to the outer `<Link>`.
3. `cursor-pointer` is added to the inner `<div>`'s `className`, matching the leaderboard convention (`Leaderboard.tsx:178`).

The grid `style`, the conditional `bg-yellow-100` for the MVP highlight, the horizontal `overflow-x-auto` wrapper around the table, and every inner `<span>` stay exactly as they were.

- [ ] **Step 4: Type-check the change**

Run:

```bash
npx tsc --noEmit
```

Expected: no new TypeScript errors from `components/MatchOverview.tsx`. (A pre-existing error from `lib/__tests__/migrate-date-format.test.ts` is unrelated and can be ignored.)

- [ ] **Step 5: Lint the change**

Run:

```bash
npm run lint
```

Expected: clean (or, at worst, only pre-existing warnings unrelated to `MatchOverview.tsx`).

- [ ] **Step 6: Manual smoke in dev server**

Run:

```bash
npm run dev
```

Open `http://localhost:3000/tran-dau/<any-completed-matchId>` in a browser. To find a valid `matchId`, browse from `/tran-dau` or pick from the admin schedule page. Then verify:

1. Click the MVP banner name (next to the ★ MVP chip). Page navigates to `/dia-thu/<mvp-player-id>`.
2. Click any row in the TURTLE team table (not just the name — anywhere on the row). Page navigates to that player's profile.
3. Click any row in the DRAGON team table. Same behaviour.
4. Resize the browser to ~360px wide. The team table should still scroll horizontally inside its container — the wrapping `<Link>` must not break this.
5. Hover any team-table row on desktop. Cursor changes to a pointer.
6. Visually inspect: no underline, no color change on player names. The page should look identical to before — only the cursor and clickability differ.

If any step fails, stop and investigate before committing.

- [ ] **Step 7: Commit**

```bash
git add components/MatchOverview.tsx
git -c commit.gpgsign=false commit -m "$(cat <<'EOF'
feat(match): link player names on match detail to profile

Wrap MVP banner name and TeamTable rows in <Link> to /dia-thu/[id] so
every public-surface player name now navigates to that player's
profile, matching the existing leaderboard and home-page convention.
EOF
)"
```

---

## Self-Review Notes

- **Spec coverage:** Both spec change sections (MVP banner, TeamTable row) covered by Task 1, Steps 2 and 3 respectively. Import requirement covered by Step 1. Visual affordance ("no underline, no color change") preserved via `className="no-underline"` in both Links. Out-of-scope items (admin surfaces, hover underline, profile self-name) correctly not in the plan.
- **Placeholder scan:** Every code block contains complete, runnable TSX. No TBDs. Commands are exact.
- **Type consistency:** `Link` from `next/link` is the only new symbol — used identically in both Steps 2 and 3. `mvp.player_id`, `r.player_id`, and the route `/dia-thu/[id]` are consistent with existing usage in `Leaderboard.tsx:111,177,198` and `app/page.tsx:167,181`.
