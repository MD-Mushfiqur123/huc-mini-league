# Week slot refill — gap-filling week creation + delete confirmation modal

**Date:** 2026-05-22
**Status:** Approved, ready for implementation planning

## Problem

Cancelling a week via the admin UI hard-deletes the matchday row and cascades through matches, `player_match`, and `point_events`. Once a week is deleted, `getNextWeekNumber` (which returns `MAX(week_number) + 1`) no longer assigns a number that fits inside `total_weeks`. Example: a 5-week season with weeks `{1, 2, 4, 5}` (week 3 deleted) returns `6`, then the POST `/api/matchdays` cap check (`weekNumber > season.total_weeks`) rejects the request. The admin can never refill the gap.

A second problem is that the delete is gated only by `window.confirm()`. The action is destructive and irreversible. The admin needs a stronger interruption before confirming.

Goal: let the admin recreate a week to fill a deleted slot, and surface the severity of deletion with a custom modal that includes a short cooldown before the confirm button enables.

## Behavior

### Slot semantics

A season exposes `total_weeks` numeric slots in the range `[1, total_weeks]`. Each slot is either occupied by a matchday row or empty. Deletion empties a slot. Creation fills the **lowest** empty slot.

Examples (total_weeks = 5):

| Existing weeks | Next assigned |
|---|---|
| `{}` | 1 |
| `{1, 2, 3}` | 4 |
| `{1, 2, 4, 5}` | 3 |
| `{2, 3}` | 1 |
| `{1, 3, 5}` | 2 |
| `{1, 2, 3, 4, 5}` | full — error |

### Deletion

Deletion behavior is unchanged: `DELETE /api/matchdays/[id]` cascades through matches, `player_match`, and `point_events`. The only change is the confirmation UX (see "Delete confirmation modal" below). The matchday row, its matches, and any recorded stats and point events are gone permanently.

### Slot reuse

After deletion, the next call to `POST /api/matchdays` returns the now-empty slot number. The admin can create a fresh week at that slot with new date, time, venue, and roster.

## Data layer changes

### `lib/db.ts:getNextWeekNumber`

Replace the `MAX(week_number) + 1` query with a lowest-missing-slot scan:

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

The sentinel return of `total_weeks + 1` preserves the existing cap check in `app/api/matchdays/route.ts:13` without needing a separate "is full" signal.

No changes to `createMatchdayWithMatches`. It already accepts an explicit `week_number` and inserts exactly `games_per_week` matches.

No changes to the schema. Matchday `status` keeps its existing CHECK constraint and back-compat values. The init-time `DELETE FROM matchdays WHERE status = 'cancelled'` and `'postponed' → 'upcoming'` rewrites in `migrateMatchdaysV1toV2` stay as defensive cleanup.

## API changes

### `POST /api/matchdays` error message

When `getNextWeekNumber` returns `total_weeks + 1`, the route already returns HTTP 400. Rewrite the message so it reflects the new mental model:

```
Mùa ${season.number} đã đủ ${season.total_weeks} tuần. Xoá một tuần để tạo mới, hoặc tăng số tuần ở bản nháp.
```

The old text referenced the would-be `weekNumber`, which is now a sentinel and would confuse the admin.

## UI changes

### Create form (`app/admin/lich-tran/them/page.tsx`)

Convert the page to an async server component so it can pre-fetch the next slot number. Pass `nextWeekNumber` and `isFull` props into the existing client form.

- Heading reflects the assigned slot:
  - `nextWeekNumber === maxOccupied + 1` (appending): `Tuần ${nextWeekNumber}`.
  - `nextWeekNumber < maxOccupied + 1` (filling a gap): `Tuần ${nextWeekNumber} (lấp slot)`.
- Full season (`isFull` true, or `nextWeekNumber > total_weeks`): render a disabled state with the message above and a link back to `/admin/lich-tran`. No form fields visible.
- The hidden `week_number` is not posted from the client. The server keeps deriving it via `getNextWeekNumber` to stay race-safe against a concurrent create.

### Schedule eyebrow (`app/admin/lich-tran/page.tsx:22`)

Change the eyebrow text from `${past.length}/${season.total_weeks} TUẦN` to `${matchdays.length}/${season.total_weeks} TUẦN ĐÃ TẠO` so the admin can read "slots used" at a glance.

### Delete confirmation modal

Replace the `window.confirm` call in `app/admin/lich-tran/[matchdayId]/sua/WeekStatusActions.tsx:35` with a custom modal rendered inside the same component (no new file; single use site).

**Trigger:** click the "Huỷ" button. The modal opens and the button is disabled until the modal closes.

**Layout:**

- Centered overlay with a dim, click-blocking backdrop.
- Heading: `XOÁ TUẦN ${weekNumber}?` rendered in red, bold.
- Body bullets:
  - Toàn bộ trận trong tuần này sẽ bị xoá vĩnh viễn.
  - Mọi thống kê và lịch sử điểm của các trận đó sẽ mất.
  - Slot tuần ${weekNumber} sẽ trống và có thể được tạo lại sau.
- Two buttons: `Quay lại` (always enabled, closes modal) and a destructive confirm button.

**Cooldown:**

- `secondsRemaining` state starts at `5` whenever the modal opens.
- A `useEffect` registers `setInterval(() => decrement(), 1000)` on open, cleared on close or unmount.
- Confirm button is disabled while `secondsRemaining > 0`. Label shows `Xác nhận sau ${secondsRemaining}s`.
- At zero, the confirm button enables and the label becomes `XOÁ VĨNH VIỄN`. Style remains red destructive.
- Click confirm: send the existing `DELETE /api/matchdays/[id]` request. On success, close the modal and `router.push('/admin/lich-tran')` followed by `router.refresh()`. On error, show the existing error string under the buttons and keep the modal open.

**Dismissal:**

- Backdrop click and `Escape` key close the modal (treated as cancel).
- Closing resets `secondsRemaining` so reopening restarts the countdown.

**Accessibility:**

- `role="dialog"`, `aria-modal="true"`.
- Heading has an `id` referenced by `aria-labelledby` on the dialog root.
- No focus trap is added; the rest of the admin shell does not use one and this single modal does not warrant a new abstraction.

## Test coverage

### `lib/__tests__/seasons.test.ts`

Add a new `describe('getNextWeekNumber', ...)` block covering:

- empty season → returns 1
- consecutive weeks `{1, 2, 3}` of 5 → returns 4
- gap mid-range `{1, 2, 4, 5}` of 5 → returns 3
- gap at start `{2, 3}` of 5 → returns 1
- multiple gaps `{1, 3, 5}` of 5 → returns 2
- season full `{1, 2, 3, 4, 5}` of 5 → returns 6 (sentinel)
- unknown season id → throws

### Existing tests

`createMatchdayWithMatches` tests in `lib/__tests__/seasons.test.ts:324` already exercise the active-season guard with explicit `week_number = 1`. No change needed.

`lib/seed.ts` calls `createMatchdayWithMatches` directly with explicit week numbers, so `npm run seed:e2e` is unaffected.

### Modal

No automated component test. Vitest jsdom would need a per-file opt-in and explicit RTL cleanup wiring, which is heavy for a single inline modal. Verify manually during implementation:

1. Open the week edit page, click "Huỷ".
2. Modal appears, confirm button disabled with label `Xác nhận sau 5s`.
3. Countdown ticks once per second; label updates each second.
4. After five seconds, button enables with label `XOÁ VĨNH VIỄN`.
5. Click confirm; redirected to `/admin/lich-tran`; the deleted week is gone.
6. From the schedule, click "Thêm tuần"; the new-week page heading reads `Tuần ${deletedSlot} (lấp slot)`. Submit; the schedule now shows the slot refilled.
7. Reopen the delete modal and press `Escape`; modal closes, countdown reset on next open.

## Out of scope

- Soft-cancel state for matchdays. The schema's `'cancelled'` and `'postponed'` values remain back-compat-only; the init-time cleanup is unchanged.
- Reusing the modal for other destructive actions. If a second use site appears, extract a shared `<DangerConfirmModal>` then. Until then, keep it inline.
- Reassigning week numbers on deletion (e.g. compacting `{1, 2, 4}` to `{1, 2, 3}`). Slots are stable identifiers.
- Changing the per-match `'cancelled'` status flow inside a week. That is unrelated.
