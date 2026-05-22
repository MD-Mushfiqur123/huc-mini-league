# Week Slot Refill Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make week creation refill the lowest empty slot left by a deleted week, and replace the native `window.confirm` delete prompt with a custom modal that includes a 5-second cooldown before the confirm button enables.

**Architecture:** `getNextWeekNumber` is rewritten to scan `[1, total_weeks]` for the lowest unoccupied slot, returning `total_weeks + 1` as a "season full" sentinel that the existing API cap check still rejects. The new-week page becomes an async server component that pre-fetches the slot number and renders a heading that distinguishes "appending" from "filling a gap". The delete confirmation modal is added inline in `WeekStatusActions.tsx` (single use site, no shared abstraction).

**Tech Stack:** Next.js 16 (App Router, `proxy.ts` middleware), TypeScript, better-sqlite3, Tailwind v4 with project `@theme` tokens (`bg-ink-900`, `bg-red-600`, `font-display`, `font-sans`), React 19, Vitest (node env for data-layer tests).

Spec: `docs/superpowers/specs/2026-05-22-week-slot-refill-design.md`.

---

## File map

| File | Action | Responsibility |
|---|---|---|
| `lib/db.ts` | Modify | Replace `getNextWeekNumber` with gap-fill scan |
| `lib/__tests__/seasons.test.ts` | Modify | Add `describe('getNextWeekNumber', ...)` block |
| `app/api/matchdays/route.ts` | Modify | Update "season full" error message |
| `app/admin/lich-tran/them/page.tsx` | Replace | Convert to async server component, pre-fetch slot info |
| `app/admin/lich-tran/them/NewWeekForm.tsx` | Create | Client form (extracted from existing `page.tsx`); receives `nextWeekNumber`, `isGapFill`, `isFull` props |
| `app/admin/lich-tran/page.tsx` | Modify | Eyebrow text now reports slots used vs total |
| `app/admin/lich-tran/[matchdayId]/sua/WeekStatusActions.tsx` | Modify | Replace native confirm with inline `WeekDeleteModal` component (5s cooldown, Escape + backdrop dismiss, accessibility attrs) |

No new database columns, no schema migration, no API surface change beyond the error string.

---

## Task 1: Gap-fill algorithm for `getNextWeekNumber`

**Files:**
- Modify: `lib/db.ts:386-389`
- Test: `lib/__tests__/seasons.test.ts` (append to end of file)

- [ ] **Step 1: Write the failing tests**

Append the following block to `lib/__tests__/seasons.test.ts` (after the existing `describe('createMatchdayWithMatches', ...)` block, before the closing of the file):

```ts
describe('getNextWeekNumber', () => {
  async function setupActiveSeason(totalWeeks: number) {
    const { createSeason, activateSeason } = await import('../db');
    const s = createSeason({ total_weeks: totalWeeks, games_per_week: 2 });
    activateSeason(s.id);
    return s;
  }

  async function insertWeeks(seasonId: number, weekNumbers: number[]) {
    const { createMatchdayWithMatches } = await import('../db');
    for (const week_number of weekNumbers) {
      createMatchdayWithMatches({
        season_id: seasonId, week_number, date: '01/11/2026', time: '17:00', venue: 'Sân Hồ Tây', notes: null,
      });
    }
  }

  it('returns 1 for an empty season', async () => {
    const { getNextWeekNumber } = await import('../db');
    const s = await setupActiveSeason(5);
    expect(getNextWeekNumber(s.id)).toBe(1);
  });

  it('returns MAX+1 when weeks are consecutive from 1', async () => {
    const { getNextWeekNumber } = await import('../db');
    const s = await setupActiveSeason(5);
    await insertWeeks(s.id, [1, 2, 3]);
    expect(getNextWeekNumber(s.id)).toBe(4);
  });

  it('returns the lowest missing week_number when a gap exists mid-range', async () => {
    const { getNextWeekNumber } = await import('../db');
    const s = await setupActiveSeason(5);
    await insertWeeks(s.id, [1, 2, 4, 5]);
    expect(getNextWeekNumber(s.id)).toBe(3);
  });

  it('returns 1 when week 1 is empty even if later weeks exist', async () => {
    const { getNextWeekNumber } = await import('../db');
    const s = await setupActiveSeason(5);
    await insertWeeks(s.id, [2, 3]);
    expect(getNextWeekNumber(s.id)).toBe(1);
  });

  it('returns the lowest of multiple gaps', async () => {
    const { getNextWeekNumber } = await import('../db');
    const s = await setupActiveSeason(5);
    await insertWeeks(s.id, [1, 3, 5]);
    expect(getNextWeekNumber(s.id)).toBe(2);
  });

  it('returns total_weeks + 1 as a sentinel when the season is full', async () => {
    const { getNextWeekNumber } = await import('../db');
    const s = await setupActiveSeason(5);
    await insertWeeks(s.id, [1, 2, 3, 4, 5]);
    expect(getNextWeekNumber(s.id)).toBe(6);
  });

  it('throws when the season does not exist', async () => {
    const { getNextWeekNumber } = await import('../db');
    expect(() => getNextWeekNumber(9999)).toThrow(/not found/i);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- lib/__tests__/seasons.test.ts -t "getNextWeekNumber"`

Expected: the empty-season test and the consecutive-weeks test PASS (current `MAX+1` already returns 1 and 4 respectively). The four gap tests FAIL because the current implementation returns `MAX+1` regardless. The full-season test PASSES (returns 6 already). The "season does not exist" test FAILS because the current implementation returns 1 for an unknown id instead of throwing.

- [ ] **Step 3: Replace the implementation**

In `lib/db.ts`, replace lines 386-389 (the existing `getNextWeekNumber` function) with:

```ts
export function getNextWeekNumber(seasonId: number): number {
  const season = getDb()
    .prepare('SELECT total_weeks FROM seasons WHERE id = ?')
    .get(seasonId) as { total_weeks: number } | undefined;
  if (!season) throw new Error(`Season ${seasonId} not found`);

  const rows = getDb()
    .prepare('SELECT week_number FROM matchdays WHERE season_id = ? ORDER BY week_number ASC')
    .all(seasonId) as Array<{ week_number: number }>;
  const occupied = new Set(rows.map(r => r.week_number));

  for (let candidate = 1; candidate <= season.total_weeks; candidate++) {
    if (!occupied.has(candidate)) return candidate;
  }
  return season.total_weeks + 1;
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npm test -- lib/__tests__/seasons.test.ts -t "getNextWeekNumber"`

Expected: all seven tests PASS.

Run the full seasons test file to ensure no regression: `npm test -- lib/__tests__/seasons.test.ts`

Expected: every test passes.

- [ ] **Step 5: Commit**

```bash
git add lib/db.ts lib/__tests__/seasons.test.ts
git -c commit.gpgsign=false commit -m "feat(db): gap-fill scan in getNextWeekNumber"
```

---

## Task 2: API error message for full season

**Files:**
- Modify: `app/api/matchdays/route.ts:13-17`

- [ ] **Step 1: Update the error message**

In `app/api/matchdays/route.ts`, replace lines 13-17 with:

```ts
  if (weekNumber > season.total_weeks) {
    return NextResponse.json({
      error: `Mùa ${season.number} đã đủ ${season.total_weeks} tuần. Xoá một tuần để tạo mới, hoặc tăng số tuần ở bản nháp.`,
    }, { status: 400 });
  }
```

The condition `weekNumber > season.total_weeks` still fires correctly because `getNextWeekNumber` returns the sentinel `total_weeks + 1` when full. Only the wording changes.

- [ ] **Step 2: Manual smoke**

Run dev server: `npm run dev`.

In another terminal, with the seeded DB at the full-season state (run `npm run seed:e2e` first if needed), open the admin schedule page, attempt to create a new week, and verify the new error string renders inside the existing red error banner (`page.tsx` shows `msg.text` when `msg.tone === 'error'`).

Expected: banner reads `Mùa N đã đủ 5 tuần. Xoá một tuần để tạo mới, hoặc tăng số tuần ở bản nháp.`

- [ ] **Step 3: Commit**

```bash
git add app/api/matchdays/route.ts
git -c commit.gpgsign=false commit -m "feat(api): rewrite full-season error message"
```

---

## Task 3: Split the new-week page into server + client

**Files:**
- Replace: `app/admin/lich-tran/them/page.tsx`
- Create: `app/admin/lich-tran/them/NewWeekForm.tsx`

- [ ] **Step 1: Create the client form**

Create `app/admin/lich-tran/them/NewWeekForm.tsx`:

```tsx
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { AdminButton, AdminField } from '@/components/admin/AdminShell';
import { DatePicker } from '@/components/admin/DatePicker';
import { TimePicker } from '@/components/admin/TimePicker';
import { VenuePicker } from '@/components/admin/VenuePicker';

type Props = {
  nextWeekNumber: number;
  isGapFill: boolean;
};

export function NewWeekForm({ nextWeekNumber, isGapFill }: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<{ text: string; tone: 'success' | 'error' } | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    const fd = new FormData(e.currentTarget);
    const res = await fetch('/api/matchdays', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        date: fd.get('date'),
        time: fd.get('time'),
        venue: fd.get('venue'),
        notes: fd.get('notes'),
      }),
    });
    if (res.ok) {
      setMsg({ text: 'Đã lưu tuần đấu!', tone: 'success' });
      setTimeout(() => {
        router.push('/admin/lich-tran');
        router.refresh();
      }, 800);
    } else {
      const data = await res.json().catch(() => null);
      setMsg({ text: data?.error ?? 'Lỗi khi lưu. Thử lại nhé.', tone: 'error' });
      setLoading(false);
    }
  }

  const heading = isGapFill ? `Tuần ${nextWeekNumber} (lấp slot)` : `Tuần ${nextWeekNumber}`;

  return (
    <div className="px-4 pt-4 lg:px-6">
      <Link href="/admin/lich-tran" className="mb-3 inline-flex items-center gap-1.5 font-sans text-[12px] font-extrabold uppercase tracking-wider text-ink-500 no-underline lg:hidden">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
        Lịch trận
      </Link>
      <div>
        <div className="mb-1 font-sans text-[10px] font-extrabold uppercase tracking-wider text-green-700">THÊM VÀO LỊCH</div>
        <h2 className="m-0 mb-2 font-display text-[28px] font-black italic leading-none tracking-tight">{heading}<span className="text-green-500">.</span></h2>
        <p className="m-0 mb-5 font-sans text-[13px] font-medium leading-snug text-ink-500">Đặt lịch xong, mọi người có thể xem trên website.</p>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <DatePicker name="date" />
          <TimePicker name="time" defaultValue="17:00" />
          <VenuePicker name="venue" />
          <AdminField label="GHI CHÚ (tuỳ chọn)" name="notes" placeholder="VD: Mang theo nước, đến sớm 15p để bốc đội." multiline />

          {msg && (
            <div className={`rounded-lg border px-3.5 py-2.5 font-sans text-[13px] font-bold ${
              msg.tone === 'success'
                ? 'border-green-700 bg-green-100 text-green-700'
                : 'border-red-700 bg-red-100 text-red-700'
            }`}>{msg.text}</div>
          )}

          <div className="mt-3 flex flex-col gap-2.5">
            <AdminButton fullWidth size="lg" variant="primary" type="submit" icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>}>
              {loading ? 'Đang lưu…' : 'Lưu tuần đấu'}
            </AdminButton>
            <AdminButton fullWidth variant="ghost" onClick={() => router.push('/admin/lich-tran')}>Huỷ</AdminButton>
          </div>
        </form>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Replace the page with an async server component**

Replace the entire contents of `app/admin/lich-tran/them/page.tsx` with:

```tsx
import Link from 'next/link';
import { requireAdmin } from '@/lib/auth';
import { getActiveSeason, getMatchdays, getNextWeekNumber } from '@/lib/db';
import { NewWeekForm } from './NewWeekForm';

export const dynamic = 'force-dynamic';

export default async function NewMatchdayPage() {
  await requireAdmin();
  const season = getActiveSeason();

  if (!season) {
    return (
      <div className="px-4 pt-4 lg:px-6">
        <Link href="/admin/lich-tran" className="mb-3 inline-flex items-center gap-1.5 font-sans text-[12px] font-extrabold uppercase tracking-wider text-ink-500 no-underline lg:hidden">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
          Lịch trận
        </Link>
        <p className="font-sans text-sm font-bold text-ink-500">
          Chưa có mùa giải đang chạy. Vào <Link href="/admin/mua-giai" className="font-extrabold text-ink-900 underline">Mùa giải</Link> để kích hoạt một mùa.
        </p>
      </div>
    );
  }

  const nextWeekNumber = getNextWeekNumber(season.id);
  const isFull = nextWeekNumber > season.total_weeks;

  if (isFull) {
    return (
      <div className="px-4 pt-4 lg:px-6">
        <Link href="/admin/lich-tran" className="mb-3 inline-flex items-center gap-1.5 font-sans text-[12px] font-extrabold uppercase tracking-wider text-ink-500 no-underline lg:hidden">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
          Lịch trận
        </Link>
        <div className="mb-1 font-sans text-[10px] font-extrabold uppercase tracking-wider text-green-700">THÊM VÀO LỊCH</div>
        <h2 className="m-0 mb-2 font-display text-[28px] font-black italic leading-none tracking-tight">Mùa đã đầy<span className="text-green-500">.</span></h2>
        <p className="m-0 mb-5 font-sans text-[13px] font-medium leading-snug text-ink-500">
          Mùa {season.number} đã đủ {season.total_weeks} tuần. Xoá một tuần để tạo mới, hoặc tăng số tuần ở bản nháp.
        </p>
      </div>
    );
  }

  const matchdays = getMatchdays(season.id);
  const isGapFill = matchdays.some(m => m.week_number > nextWeekNumber);

  return <NewWeekForm nextWeekNumber={nextWeekNumber} isGapFill={isGapFill} />;
}
```

- [ ] **Step 3: Type check**

Run: `npx tsc --noEmit`

Expected: no errors.

- [ ] **Step 4: Manual smoke**

Run dev server: `npm run dev`. Log in to admin. Visit `/admin/lich-tran/them`. Verify the heading reads `Tuần N` where N is the lowest empty slot. If you delete a non-trailing week (e.g. week 2 of 5 with weeks 1–5 present), re-visit the page, and confirm the heading reads `Tuần 2 (lấp slot)`. Re-fill the season and visit again to confirm the "Mùa đã đầy" message renders without form fields.

- [ ] **Step 5: Commit**

```bash
git add app/admin/lich-tran/them/page.tsx app/admin/lich-tran/them/NewWeekForm.tsx
git -c commit.gpgsign=false commit -m "feat(admin): new-week page shows assigned slot + full-season state"
```

---

## Task 4: Schedule eyebrow text

**Files:**
- Modify: `app/admin/lich-tran/page.tsx:22`

- [ ] **Step 1: Update the eyebrow string**

In `app/admin/lich-tran/page.tsx`, locate the `SectionHead` element near line 22 and replace its `eyebrow` prop expression:

Find:

```tsx
            eyebrow={season ? `MÙA ${season.number} · ${past.length}/${season.total_weeks} TUẦN` : 'CHƯA CÓ MÙA'}
```

Replace with:

```tsx
            eyebrow={season ? `MÙA ${season.number} · ${matchdays.length}/${season.total_weeks} TUẦN ĐÃ TẠO` : 'CHƯA CÓ MÙA'}
```

`matchdays` is already in scope from line 13 (`const matchdays = season ? getMatchdays(season.id) : [];`).

- [ ] **Step 2: Manual smoke**

Reload the admin schedule. Eyebrow should read `MÙA N · X/Y TUẦN ĐÃ TẠO`, where X is the count of existing matchdays for the active season (including any past or upcoming) and Y is `total_weeks`.

- [ ] **Step 3: Commit**

```bash
git add app/admin/lich-tran/page.tsx
git -c commit.gpgsign=false commit -m "feat(admin): schedule eyebrow reports slots used"
```

---

## Task 5: Delete confirmation modal with 5-second cooldown

**Files:**
- Modify: `app/admin/lich-tran/[matchdayId]/sua/WeekStatusActions.tsx`

- [ ] **Step 1: Replace the component file**

Replace the entire contents of `app/admin/lich-tran/[matchdayId]/sua/WeekStatusActions.tsx` with:

```tsx
'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AdminButton } from '@/components/admin/AdminShell';
import type { Matchday } from '@/lib/db';

type Pending = Matchday['status'] | 'delete' | null;

export default function WeekStatusActions({ matchday }: { matchday: Matchday }) {
  const router = useRouter();
  const [pending, setPending] = useState<Pending>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  async function setStatus(status: Matchday['status'], confirmText: string) {
    if (!confirm(confirmText)) return;
    setPending(status);
    setError(null);
    const res = await fetch(`/api/matchdays/${matchday.id}/status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({ error: 'Lỗi' }));
      setError(data.error ?? 'Lỗi');
      setPending(null);
      return;
    }
    setPending(null);
    router.refresh();
  }

  async function performDelete() {
    setPending('delete');
    setError(null);
    const res = await fetch(`/api/matchdays/${matchday.id}`, { method: 'DELETE' });
    if (!res.ok) {
      const data = await res.json().catch(() => ({ error: 'Lỗi' }));
      setError(data.error ?? 'Lỗi');
      setPending(null);
      return;
    }
    setConfirmOpen(false);
    router.push('/admin/lich-tran');
    router.refresh();
  }

  if (matchday.status === 'completed') {
    return (
      <div className="flex items-center gap-3">
        <span className="font-sans text-[12px] font-extrabold uppercase tracking-wider text-green-700">ĐÃ KẾT THÚC</span>
        <button
          type="button"
          onClick={() => setStatus('upcoming', `Mở lại Tuần ${matchday.week_number}?`)}
          disabled={pending !== null}
          className="font-sans text-[11px] font-extrabold uppercase tracking-wider text-ink-500 underline disabled:opacity-50"
        >
          {pending === 'upcoming' ? 'Đang mở…' : 'Mở lại'}
        </button>
      </div>
    );
  }

  return (
    <>
      <div className="flex flex-col items-start gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <AdminButton
            variant="primary"
            size="sm"
            disabled={pending !== null}
            onClick={() => setStatus('completed', `Kết thúc Tuần ${matchday.week_number}?`)}
          >
            {pending === 'completed' ? 'Đang kết thúc…' : 'Kết thúc tuần'}
          </AdminButton>
          <AdminButton
            variant="danger"
            size="sm"
            disabled={pending !== null}
            onClick={() => {
              setError(null);
              setConfirmOpen(true);
            }}
          >
            Huỷ
          </AdminButton>
        </div>
        {error && !confirmOpen && <div className="font-sans text-xs font-bold text-red-600">{error}</div>}
      </div>
      {confirmOpen && (
        <WeekDeleteModal
          weekNumber={matchday.week_number}
          isPending={pending === 'delete'}
          error={error}
          onConfirm={performDelete}
          onClose={() => {
            if (pending === 'delete') return;
            setConfirmOpen(false);
            setError(null);
          }}
        />
      )}
    </>
  );
}

function WeekDeleteModal({
  weekNumber,
  isPending,
  error,
  onConfirm,
  onClose,
}: {
  weekNumber: number;
  isPending: boolean;
  error: string | null;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const [secondsRemaining, setSecondsRemaining] = useState(5);

  useEffect(() => {
    const id = setInterval(() => {
      setSecondsRemaining(s => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const ready = secondsRemaining === 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="week-delete-heading"
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink-900/60 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-2xl border-2 border-ink-900 bg-white p-5 shadow-[0_4px_0_var(--color-ink-900)]"
        onClick={e => e.stopPropagation()}
      >
        <h2
          id="week-delete-heading"
          className="m-0 font-display text-2xl font-black italic leading-none tracking-tight text-red-700"
        >
          XOÁ TUẦN {weekNumber}?
        </h2>
        <ul className="mt-4 flex flex-col gap-2 font-sans text-[13px] font-medium text-ink-900">
          <li>• Toàn bộ trận trong tuần này sẽ bị xoá vĩnh viễn.</li>
          <li>• Mọi thống kê và lịch sử điểm của các trận đó sẽ mất.</li>
          <li>• Slot tuần {weekNumber} sẽ trống và có thể được tạo lại sau.</li>
        </ul>
        {error && (
          <div className="mt-3 rounded-lg border border-red-700 bg-red-100 px-3 py-2 font-sans text-xs font-bold text-red-700">
            {error}
          </div>
        )}
        <div className="mt-5 flex flex-col gap-2">
          <button
            type="button"
            disabled={!ready || isPending}
            onClick={onConfirm}
            className="h-11 rounded-lg border-2 border-ink-900 bg-red-600 px-4 font-sans text-sm font-extrabold uppercase tracking-wider text-white shadow-[0_2px_0_var(--color-ink-900)] disabled:opacity-50"
          >
            {isPending
              ? 'Đang xoá…'
              : ready
              ? 'XOÁ VĨNH VIỄN'
              : `Xác nhận sau ${secondsRemaining}s`}
          </button>
          <button
            type="button"
            disabled={isPending}
            onClick={onClose}
            className="h-11 rounded-lg border-2 border-ink-900 bg-white px-4 font-sans text-sm font-extrabold uppercase tracking-wider text-ink-900 disabled:opacity-50"
          >
            Quay lại
          </button>
        </div>
      </div>
    </div>
  );
}
```

Key behaviors:
- `confirmOpen` state controls modal visibility.
- `Huỷ` button only opens the modal — no `window.confirm` call.
- The modal mounts fresh each open (state reset to `secondsRemaining = 5`).
- Backdrop click and Escape both call `onClose`, which is a no-op while a delete is mid-flight (`pending === 'delete'`) so the modal doesn't disappear while the request is in flight.
- On error, the message renders inside the modal (so the user sees it in context). When the modal is closed, any lingering error is cleared.
- `Kết thúc tuần` still uses the existing native `confirm()` — that flow is not destructive in the same way and is out of scope.

- [ ] **Step 2: Type check**

Run: `npx tsc --noEmit`

Expected: no errors.

- [ ] **Step 3: Manual smoke — happy path**

Run `npm run dev`. Log in to admin. Open a week edit page (`/admin/lich-tran/<id>/sua`). Click `Huỷ`.

Expected:
- Modal appears with red heading `XOÁ TUẦN N?`.
- Three bullet items render exactly as specified.
- Confirm button reads `Xác nhận sau 5s` and is disabled (visibly dimmed via `disabled:opacity-50`).
- Each second the label counts down: `4s`, `3s`, `2s`, `1s`.
- After 5 seconds total, the button becomes enabled and reads `XOÁ VĨNH VIỄN`.
- Click `XOÁ VĨNH VIỄN`: label switches to `Đang xoá…`, then page redirects to `/admin/lich-tran`. The deleted week is gone from the schedule.

- [ ] **Step 4: Manual smoke — dismiss paths**

Reopen the modal. Verify each dismiss path resets the countdown to 5 when the modal is reopened:

- Click the dimmed backdrop area outside the dialog → modal closes.
- Reopen, press `Escape` → modal closes.
- Reopen, click `Quay lại` → modal closes.

For each path, reopen the modal afterwards and confirm `secondsRemaining` starts at 5 again.

- [ ] **Step 5: Manual smoke — slot refill**

After deleting a non-trailing week (e.g. week 3 of 5 with all weeks present), go to `/admin/lich-tran/them`. Confirm the heading reads `Tuần 3 (lấp slot)`. Submit a valid date; verify the schedule lists weeks 1, 2, 3, 4, 5 in order with the new week occupying slot 3.

- [ ] **Step 6: Commit**

```bash
git add app/admin/lich-tran/[matchdayId]/sua/WeekStatusActions.tsx
git -c commit.gpgsign=false commit -m "feat(admin): cooldown modal for week delete"
```

---

## Final verification

- [ ] **Run the full test suite**

Run: `npm test`

Expected: every test passes. The new `getNextWeekNumber` block adds seven tests; the rest of the suite is untouched.

- [ ] **Run the type checker**

Run: `npx tsc --noEmit`

Expected: no errors.

- [ ] **Run the linter**

Run: `npm run lint`

Expected: no errors.

- [ ] **End-to-end manual smoke**

1. `npm run seed:e2e` — reset to a clean 5-week × 2-game seed (this deletes `data/huc.db*`).
2. `npm run dev`, log in to admin.
3. Visit `/admin/lich-tran`. Note the eyebrow reads `MÙA 1 · 5/5 TUẦN ĐÃ TẠO`.
4. Open week 3, click `Huỷ`, wait 5 seconds, click `XOÁ VĨNH VIỄN`. Redirected to schedule. Eyebrow now reads `4/5 TUẦN ĐÃ TẠO`. Week 3 is missing from the list.
5. Click `+` to add a new week. Heading reads `Tuần 3 (lấp slot)`. Submit with a valid date. Schedule now lists weeks 1, 2, 3, 4, 5 again with the new entry in slot 3.
6. Delete a different week (say week 2). Visit `them` again. Heading reads `Tuần 2 (lấp slot)`. Cancel out of the form (click `Huỷ` button at the bottom of the form, not the destructive one). Re-fill from the schedule's `+` action.
7. With all 5 slots full, visit `them`. The page renders the "Mùa đã đầy" message and no form fields.
8. Attempt a POST to `/api/matchdays` via the network panel while full — server returns 400 with the updated error string.
