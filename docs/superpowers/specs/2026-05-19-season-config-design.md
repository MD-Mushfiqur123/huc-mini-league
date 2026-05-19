# Season config — preparation phase + lock

**Date:** 2026-05-19
**Status:** Approved, ready for implementation planning

## Problem

Season creation hardcodes 8 matchdays × 2 matches. Admin cannot adjust before a season begins. No notion of a draft/preparation phase — clicking "Bắt đầu Mùa N" immediately commits config and stamps `started_at`.

Goal: let admin configure season parameters during a preparation phase, lock the config once the season starts, and keep that lock for the season's lifetime.

## Terminology

Internal storage names (`matchdays`, `matches`) stay; user-facing language standardises:

- **week** = a matchday (one scheduled date with one or more games)
- **game** = a match (one head-to-head played within a week)

Vietnamese UI: `TUẦN` for week, `TRẬN` for game. Existing `VÒNG` strings get renamed.

## Configurable fields

| Field | Type | Default | Editable in draft | Locked after activation |
|---|---|---|---|---|
| `number` | int | auto = `MAX(number) + 1` | no (auto) | yes |
| `total_weeks` | int ≥ 1 | 5 | yes | yes |
| `games_per_week` | int ≥ 1 | 2 | yes | yes |
| `planned_start_date` | DD/MM/YYYY, nullable | none | yes | yes (display only) |

`games_per_week` is season-level and applies to every week. Cancellation/postponement is handled per-week via existing `matchdays.status` (`upcoming | completed | postponed | cancelled`) — the game count is not reduced.

Drafts and active seasons **cannot coexist**. Admin must archive the active season before creating a new draft. At most one season may exist in `draft` or `active` status at any time; archived seasons accumulate without limit.

## State machine

```
(none) ──createSeason()──▶ draft ──activateSeason()──▶ active ──archiveSeason()──▶ archived
                             │
                             └──deleteDraftSeason()──▶ (deleted)
```

Transitions:

- `createSeason({ total_weeks, games_per_week, planned_start_date? })` — inserts row with `status='draft'`. Throws if any row has `status IN ('draft','active')`. Assigns `number = MAX(number) + 1`.
- `updateDraftSeason(id, partial)` — updates `total_weeks`, `games_per_week`, `planned_start_date`. Throws if `status != 'draft'`.
- `activateSeason(id)` — sets `status='active'`, `started_at=date('now')`. Throws if `status != 'draft'` or another row has `status='active'`.
- `deleteDraftSeason(id)` — hard delete. Throws if `status != 'draft'` or any matchday references the season.
- `archiveSeason(id, kingId, queenId)` — existing fn; updates `status='archived'`, `ended_at=date('now')`, snapshots awards. Reads switch from `is_active=1` to `status='active'`.

No `active → draft` or `archived → active` transitions. Lock is permanent for the season's lifetime.

**Lock rule, in one line:** all writes to the four config fields go through `updateDraftSeason`, which requires `status='draft'`.

## Schema

```sql
seasons (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  number INTEGER NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK(status IN ('draft','active','archived')),
  total_weeks INTEGER NOT NULL DEFAULT 5,
  games_per_week INTEGER NOT NULL DEFAULT 2,
  planned_start_date TEXT,                       -- DD/MM/YYYY, nullable
  started_at TEXT,                               -- set on activate
  ended_at TEXT,                                 -- set on archive
  king_player_id TEXT REFERENCES players(id),
  queen_player_id TEXT REFERENCES players(id)
);

matchdays (
  ...
  week_number INTEGER NOT NULL,                  -- renamed from round_number
  ...
);
```

### Migration (in `initSchema`, idempotent)

Fresh DBs get the new schema directly from the `CREATE TABLE IF NOT EXISTS` statement. Existing DBs go through the steps below — each guarded by a PRAGMA `table_info` check before mutation.

1. `ALTER TABLE seasons ADD COLUMN status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','active','archived'))`. Default matches the schema declaration; existing rows get `'draft'` temporarily and are overwritten in step 5.
2. `ALTER TABLE seasons ADD COLUMN games_per_week INTEGER NOT NULL DEFAULT 2`.
3. `ALTER TABLE seasons ADD COLUMN planned_start_date TEXT`.
4. `ALTER TABLE seasons RENAME COLUMN total_rounds TO total_weeks`.
5. Backfill: `UPDATE seasons SET status = CASE WHEN is_active = 1 THEN 'active' ELSE 'archived' END`. Runs once, guarded by checking whether `is_active` column still exists.
6. `ALTER TABLE seasons DROP COLUMN is_active` (requires SQLite ≥ 3.35).
7. `ALTER TABLE matchdays RENAME COLUMN round_number TO week_number`.

## API

| Method | Path | Body | Notes |
|---|---|---|---|
| POST | `/api/seasons` | `{ total_weeks, games_per_week, planned_start_date? }` | Creates draft. Server assigns `number`. 409 if draft or active exists. |
| PATCH | `/api/seasons/[id]` | partial of editable fields | 400 if status ≠ draft. Server validates ranges and date format. |
| POST | `/api/seasons/[id]/activate` | — | Draft → active. 400 if not draft. 409 if another active exists. |
| POST | `/api/seasons/[id]/archive` | `{ kingId, queenId }` | Active → archived. Unchanged from today, just reads `status='active'`. |
| DELETE | `/api/seasons/[id]` | — | Draft only. 400 otherwise. |

All routes gated by `requireAdmin()`. Error shape: `{ error: string }`.

## UI

### Routes

```
/admin/mua-giai
  • no seasons             → "Tạo Mùa 1" button → POST /api/seasons (defaults) → redirect to draft detail
  • draft exists           → redirect to /admin/mua-giai/[draftId]
  • active exists          → redirect to /admin/mua-giai/[activeId]
  • only archived          → list + "Tạo Mùa N+1" (N = max archived number)

/admin/mua-giai/[seasonId]
  • status='draft'         → editable form + "Bắt đầu mùa" CTA + "Xoá bản nháp"
  • status='active'        → locked config summary + progress + archive flow
  • status='archived'      → read-only summary
```

### Sidebar (`layout.tsx`)

Add `NHÁP` chip (yellow/warning variant) for draft seasons. Draft is pinned at top of the list.

### New components

- `SeasonDraftForm.tsx` — controlled form with three inputs (`total_weeks`, `games_per_week`, `planned_start_date`), single "Lưu" button → `PATCH /api/seasons/[id]`. Inline validation: `total_weeks ≥ 1`, `games_per_week ≥ 1`, date matches `DD/MM/YYYY`.
- `ActivateSeasonButton.tsx` — confirm dialog ("Khoá cấu hình & bắt đầu?"), POST `/activate`, refresh.

### Reused

`SeasonActions.tsx` — repurposed. "Bắt đầu Mùa N+1" now POSTs `/api/seasons` with defaults `{ total_weeks: 5, games_per_week: 2 }`, then routes to the draft detail page. Admin edits inline before activating.

Default-then-edit (no modal-first) matches the existing master/detail pattern used in `dia-thu` and `lich-tran`.

### Locked view

Active/archived seasons show config as static label rows in the same slot the draft form occupies — TUẦN: 5, TRẬN/TUẦN: 2, NGÀY DỰ KIẾN: 28/10/2026. No edit affordance.

## Downstream changes

### `createMatchdayWithMatches`

- Drop `matchCount = 2` default. Signature becomes `createMatchdayWithMatches(data, gameCount: number)`.
- Caller (matchday create flow) reads `season.games_per_week` and passes it.
- Guard inside: throw if `season.status !== 'active'`.

### `round_number` → `week_number` rename

- DB rename per migration step 7.
- `Matchday` type, `getMatchdays`/`getMatchday` ORDER BY, leaderboard queries, player-match-log queries — all updated.
- Tradeoff considered: leaving `round_number` would save churn but produce a mixed vocabulary (`total_weeks` + `round_number`) that costs every future reader. Rename wins.

### Vietnamese copy sweep (`VÒNG` → `TUẦN`)

- `app/page.tsx:77` — `VÒNG X/Y` → `TUẦN X/Y`
- `app/admin/lich-tran/page.tsx:22` — `X/Y VÒNG` → `X/Y TUẦN`
- `app/admin/mua-giai/[seasonId]/page.tsx:38` — `VÒNG` → `TUẦN`
- `app/admin/mua-giai/[seasonId]/page.tsx:55` — `Còn X vòng nữa` → `Còn X tuần nữa`
- `app/admin/mua-giai/layout.tsx:24` — `X vòng` → `X tuần`
- One grep pass for any other `vòng`/`VÒNG` referring to a matchday.

Route slugs (`lich-tran`, `tran-dau`, `ghi-tran`) are kept — they refer to schedule/match/recording, not the matchday concept, so renaming has no upside and breaks bookmarks.

### Seed

`lib/seed.ts:10` — replace `createSeason(1, 8)` with `createSeason({ total_weeks: 5, games_per_week: 2 })` followed by `activateSeason(id)`. Seed wants ready-to-play data, not a draft.

### Test fixtures

`lib/__tests__/points.test.ts:164` — raw insert updated to new columns: `INSERT INTO seasons (number, total_weeks, games_per_week, status) VALUES (1, 5, 2, 'active')`.

## Testing

### Unit (new file: `lib/__tests__/seasons.test.ts`)

- `createSeason` assigns next number; throws when draft or active exists.
- `updateDraftSeason` rejects writes when `status ≠ 'draft'`.
- `activateSeason` flips draft → active, stamps `started_at`, rejects when another active exists.
- `deleteDraftSeason` allowed only on draft; rejects when matchdays reference it.
- `archiveSeason` flips active → archived, snapshots king/queen.
- `createMatchdayWithMatches` throws on non-active season; inserts exactly `games_per_week` matches.

### Migration

In-memory DB pre-loaded with the v1 schema (`is_active`, `total_rounds`, `round_number`); run `initSchema`; assert all rename/add/drop steps applied and `status` backfilled correctly from `is_active`.

### Manual smoke

1. Fresh DB → "Tạo Mùa 1" → draft created → edit fields → save → activate → can create weeks → can archive.
2. Existing DB with Mùa 1 active → migration runs → still shows "ĐANG" → archive works → can create Mùa 2 draft.
3. Activation guards: try to create a second draft (blocked), confirm no UI path edits an active season's config.

## Rollout

Single PR, single migration on next `initSchema` boot. No feature flag, no phased rollout — solo dev, low-stakes data. Back up `data/huc.db` before merging.

## Out of scope

- Editing season config after activation. Locked.
- Pause / extend mid-season. Would require breaking the lock; not supported.
- Multiple drafts. One at a time.
- Weekly cadence / auto-scheduled week creation. Admin still creates each week manually via `/admin/lich-tran`.
