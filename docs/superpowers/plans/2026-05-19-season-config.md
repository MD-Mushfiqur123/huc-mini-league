# Season Config Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let admin configure season parameters (`total_weeks`, `games_per_week`, `planned_start_date`) during a draft phase, then lock the config when the season activates.

**Architecture:** New explicit `status` enum (`draft | active | archived`) on `seasons` replaces the `is_active` flag. Lock = `status='draft'` gates all config writes via a single `updateDraftSeason` function. Schema also renames `total_rounds` → `total_weeks` and `matchdays.round_number` → `matchdays.week_number` for terminology consistency. New admin routes (`PATCH /api/seasons/[id]`, `POST /api/seasons/[id]/activate`, `DELETE /api/seasons/[id]`, `POST /api/seasons/[id]/archive`) drive a default-then-edit UI flow.

**Tech Stack:** Next.js 16 (App Router, `proxy.ts` auth), better-sqlite3, vitest, Tailwind v4. Vietnamese UI strings.

**Spec:** `docs/superpowers/specs/2026-05-19-season-config-design.md`.

**Note on commits:** This repo has a local GPG signing server misconfig. Every commit command in this plan uses `git -c commit.gpgsign=false commit …`. Do NOT skip this.

---

## File Structure

**Modify:**
- `lib/db.ts` — schema CREATE TABLE, migration steps, `Season` type, season CRUD fns, `Matchday` type, `createMatchdayWithMatches`, queries referencing `round_number`/`is_active`.
- `lib/seed.ts:10` — adapt to new `createSeason` signature + immediate activate.
- `lib/__tests__/points.test.ts:164` — fixture insert uses new columns.
- `app/api/seasons/route.ts` — POST now creates a draft from defaults (no `number` body field).
- `app/admin/mua-giai/page.tsx` — branches on draft/active presence.
- `app/admin/mua-giai/[seasonId]/page.tsx` — branches on `status`; draft shows form, active shows locked summary.
- `app/admin/mua-giai/layout.tsx` — sidebar: add `NHÁP` chip variant, pin draft.
- `app/admin/mua-giai/SeasonActions.tsx` — re-purpose: POST defaults → redirect to draft detail.
- `app/page.tsx`, `app/admin/lich-tran/page.tsx` — `VÒNG` → `TUẦN` copy sweep.

**Create:**
- `app/api/seasons/[id]/route.ts` — PATCH (draft edit), DELETE (draft only).
- `app/api/seasons/[id]/activate/route.ts` — POST (draft → active).
- `app/api/seasons/[id]/archive/route.ts` — POST (active → archived).
- `app/admin/mua-giai/[seasonId]/SeasonDraftForm.tsx` — 3-field controlled form.
- `app/admin/mua-giai/[seasonId]/ActivateSeasonButton.tsx` — confirm + POST.
- `app/admin/mua-giai/[seasonId]/DeleteDraftButton.tsx` — small confirm + DELETE.
- `lib/__tests__/seasons.test.ts` — season state machine + migration unit tests.

**No tests for:** React UI components (repo has no RTL/jsdom setup) — covered by manual smoke. API route handlers (repo pattern is to test underlying DB fns).

---

## Conventions for every code step

- Test pattern: copy the setup block from `lib/__tests__/points.test.ts:1-20` (tmpdir, `HUC_DB_PATH` env, `vi.resetModules`, dynamic `await import('../db')` inside each test).
- Commit format (Conventional Commits, matches recent history): `feat(db): add status enum to seasons`, `feat(admin): draft form for season prep`, etc.
- Run `npm test` and `npx tsc --noEmit` before every commit.

---

## Task 1: Schema migration — extend `initSchema`

**Files:**
- Modify: `lib/db.ts:31-104` (CREATE TABLE for seasons, matchdays; migration block)
- Test: `lib/__tests__/seasons.test.ts` (new)

- [ ] **Step 1: Write failing migration test**

Create `lib/__tests__/seasons.test.ts` with this content:

```typescript
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import path from 'path';
import fs from 'fs';
import os from 'os';
import Database from 'better-sqlite3';

let tmpDir: string;
let dbPath: string;

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'huc-seasons-'));
  dbPath = path.join(tmpDir, 'huc.db');
  process.env.HUC_DB_PATH = dbPath;
  vi.resetModules();
});

afterEach(() => {
  delete process.env.HUC_DB_PATH;
  try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch {}
});

describe('initSchema — fresh DB', () => {
  it('creates seasons table with status, total_weeks, games_per_week, planned_start_date', async () => {
    const { getDb } = await import('../db');
    const cols = getDb().prepare('PRAGMA table_info(seasons)').all() as Array<{ name: string }>;
    const names = cols.map(c => c.name);
    expect(names).toContain('status');
    expect(names).toContain('total_weeks');
    expect(names).toContain('games_per_week');
    expect(names).toContain('planned_start_date');
    expect(names).not.toContain('is_active');
    expect(names).not.toContain('total_rounds');
  });

  it('creates matchdays table with week_number (not round_number)', async () => {
    const { getDb } = await import('../db');
    const cols = getDb().prepare('PRAGMA table_info(matchdays)').all() as Array<{ name: string }>;
    const names = cols.map(c => c.name);
    expect(names).toContain('week_number');
    expect(names).not.toContain('round_number');
  });
});

describe('initSchema — migration from v1', () => {
  function buildV1Db(rows: Array<{ number: number; total_rounds: number; is_active: 0 | 1; ended_at?: string | null }>) {
    const db = new Database(dbPath);
    db.exec(`
      CREATE TABLE players (id TEXT PRIMARY KEY, name TEXT NOT NULL, gender TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'HANDLER', number INTEGER);
      CREATE TABLE seasons (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        number INTEGER NOT NULL UNIQUE,
        total_rounds INTEGER NOT NULL DEFAULT 8,
        started_at TEXT,
        ended_at TEXT,
        is_active INTEGER NOT NULL DEFAULT 1,
        king_player_id TEXT REFERENCES players(id),
        queen_player_id TEXT REFERENCES players(id)
      );
      CREATE TABLE matchdays (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        season_id INTEGER NOT NULL REFERENCES seasons(id),
        round_number INTEGER NOT NULL,
        date TEXT NOT NULL,
        time TEXT NOT NULL DEFAULT '17:00',
        venue TEXT NOT NULL DEFAULT 'Sân Hồ Tây',
        notes TEXT,
        status TEXT NOT NULL DEFAULT 'upcoming'
      );
    `);
    const ins = db.prepare('INSERT INTO seasons (number, total_rounds, is_active, ended_at) VALUES (?, ?, ?, ?)');
    for (const r of rows) ins.run(r.number, r.total_rounds, r.is_active, r.ended_at ?? null);
    db.close();
  }

  it('renames total_rounds → total_weeks and round_number → week_number', async () => {
    buildV1Db([{ number: 1, total_rounds: 8, is_active: 1 }]);
    const { getDb } = await import('../db');
    const seasonCols = (getDb().prepare('PRAGMA table_info(seasons)').all() as Array<{ name: string }>).map(c => c.name);
    expect(seasonCols).toContain('total_weeks');
    expect(seasonCols).not.toContain('total_rounds');
    const mdCols = (getDb().prepare('PRAGMA table_info(matchdays)').all() as Array<{ name: string }>).map(c => c.name);
    expect(mdCols).toContain('week_number');
    expect(mdCols).not.toContain('round_number');
  });

  it('adds status/games_per_week/planned_start_date and drops is_active', async () => {
    buildV1Db([{ number: 1, total_rounds: 8, is_active: 1 }]);
    const { getDb } = await import('../db');
    const cols = (getDb().prepare('PRAGMA table_info(seasons)').all() as Array<{ name: string }>).map(c => c.name);
    expect(cols).toContain('status');
    expect(cols).toContain('games_per_week');
    expect(cols).toContain('planned_start_date');
    expect(cols).not.toContain('is_active');
  });

  it('backfills status from is_active (1 → active, 0 → archived)', async () => {
    buildV1Db([
      { number: 1, total_rounds: 8, is_active: 0, ended_at: '2026-04-01' },
      { number: 2, total_rounds: 8, is_active: 1 },
    ]);
    const { getDb } = await import('../db');
    const rows = getDb().prepare('SELECT number, status FROM seasons ORDER BY number').all() as Array<{ number: number; status: string }>;
    expect(rows).toEqual([
      { number: 1, status: 'archived' },
      { number: 2, status: 'active' },
    ]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- lib/__tests__/seasons.test.ts`
Expected: fails because schema still uses `is_active`, `total_rounds`, `round_number`.

- [ ] **Step 3: Update `CREATE TABLE` blocks in `initSchema`**

In `lib/db.ts`, replace the `seasons` and `matchdays` `CREATE TABLE` statements:

```typescript
    CREATE TABLE IF NOT EXISTS seasons (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      number INTEGER NOT NULL UNIQUE,
      status TEXT NOT NULL DEFAULT 'draft'
        CHECK(status IN ('draft','active','archived')),
      total_weeks INTEGER NOT NULL DEFAULT 5,
      games_per_week INTEGER NOT NULL DEFAULT 2,
      planned_start_date TEXT,
      started_at TEXT,
      ended_at TEXT,
      king_player_id TEXT REFERENCES players(id),
      queen_player_id TEXT REFERENCES players(id)
    );

    CREATE TABLE IF NOT EXISTS matchdays (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      season_id INTEGER NOT NULL REFERENCES seasons(id),
      week_number INTEGER NOT NULL,
      date TEXT NOT NULL,
      time TEXT NOT NULL DEFAULT '17:00',
      venue TEXT NOT NULL DEFAULT 'Sân Hồ Tây',
      notes TEXT,
      status TEXT NOT NULL DEFAULT 'upcoming'
        CHECK(status IN ('upcoming','completed','postponed','cancelled'))
    );
```

- [ ] **Step 4: Add migration steps after the `db.exec` block**

In `lib/db.ts`, immediately after the existing `addColumnIfMissing` calls (around line 102-103), add:

```typescript
  migrateSeasonsV1toV2(db);
  migrateMatchdaysV1toV2(db);
```

Then add these helpers near `addColumnIfMissing`:

```typescript
function migrateSeasonsV1toV2(db: Database.Database) {
  const cols = db.prepare(`PRAGMA table_info(seasons)`).all() as Array<{ name: string }>;
  const names = new Set(cols.map(c => c.name));

  if (!names.has('status')) {
    db.exec(`ALTER TABLE seasons ADD COLUMN status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','active','archived'))`);
  }
  if (!names.has('games_per_week')) {
    db.exec(`ALTER TABLE seasons ADD COLUMN games_per_week INTEGER NOT NULL DEFAULT 2`);
  }
  if (!names.has('planned_start_date')) {
    db.exec(`ALTER TABLE seasons ADD COLUMN planned_start_date TEXT`);
  }
  if (names.has('total_rounds') && !names.has('total_weeks')) {
    db.exec(`ALTER TABLE seasons RENAME COLUMN total_rounds TO total_weeks`);
  }
  if (names.has('is_active')) {
    db.exec(`UPDATE seasons SET status = CASE WHEN is_active = 1 THEN 'active' ELSE 'archived' END`);
    db.exec(`ALTER TABLE seasons DROP COLUMN is_active`);
  }
}

function migrateMatchdaysV1toV2(db: Database.Database) {
  const cols = db.prepare(`PRAGMA table_info(matchdays)`).all() as Array<{ name: string }>;
  const names = new Set(cols.map(c => c.name));
  if (names.has('round_number') && !names.has('week_number')) {
    db.exec(`ALTER TABLE matchdays RENAME COLUMN round_number TO week_number`);
  }
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npm test -- lib/__tests__/seasons.test.ts`
Expected: all 5 migration tests PASS.

Run: `npm test`
Expected: most other tests will now FAIL because they reference old columns (e.g. `points.test.ts:164`). That is OK for this task — they get fixed in later tasks. Verify the failures are only column-not-found / type errors, not schema corruption.

- [ ] **Step 6: Commit**

```bash
git add lib/db.ts lib/__tests__/seasons.test.ts
git -c commit.gpgsign=false commit -m "feat(db): schema migration for season status enum + week/game terminology"
```

---

## Task 2: Update `Season` type + read helpers

**Files:**
- Modify: `lib/db.ts:113-130` (Season type, getActiveSeason, getAllSeasons)
- Test: `lib/__tests__/seasons.test.ts`

- [ ] **Step 1: Add failing test for read helpers**

Append to `lib/__tests__/seasons.test.ts`:

```typescript
describe('getActiveSeason / getAllSeasons', () => {
  it('getActiveSeason returns the row with status=active', async () => {
    const { getDb, getActiveSeason } = await import('../db');
    getDb().prepare(`INSERT INTO seasons (number, status, total_weeks, games_per_week) VALUES (1, 'archived', 5, 2)`).run();
    getDb().prepare(`INSERT INTO seasons (number, status, total_weeks, games_per_week) VALUES (2, 'active', 5, 2)`).run();
    const s = getActiveSeason();
    expect(s?.number).toBe(2);
    expect(s?.status).toBe('active');
    expect(s?.total_weeks).toBe(5);
    expect(s?.games_per_week).toBe(2);
  });

  it('getActiveSeason returns null when no active row exists', async () => {
    const { getDb, getActiveSeason } = await import('../db');
    getDb().prepare(`INSERT INTO seasons (number, status, total_weeks, games_per_week) VALUES (1, 'draft', 5, 2)`).run();
    expect(getActiveSeason()).toBeNull();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- lib/__tests__/seasons.test.ts -t "getActiveSeason"`
Expected: FAIL — `Season` type still has `is_active`, and `getActiveSeason` query is `WHERE is_active = 1`.

- [ ] **Step 3: Update `Season` type**

Replace lines around `lib/db.ts:113-122`:

```typescript
export type SeasonStatus = 'draft' | 'active' | 'archived';

export type Season = {
  id: number;
  number: number;
  status: SeasonStatus;
  total_weeks: number;
  games_per_week: number;
  planned_start_date: string | null;
  started_at: string | null;
  ended_at: string | null;
  king_player_id: string | null;
  queen_player_id: string | null;
};
```

- [ ] **Step 4: Update `getActiveSeason`**

Replace lines around `lib/db.ts:124-126`:

```typescript
export function getActiveSeason(): Season | null {
  return getDb().prepare(`SELECT * FROM seasons WHERE status = 'active' LIMIT 1`).get() as Season | null;
}
```

- [ ] **Step 5: Add `getDraftSeason`**

Add just below `getActiveSeason`:

```typescript
export function getDraftSeason(): Season | null {
  return getDb().prepare(`SELECT * FROM seasons WHERE status = 'draft' LIMIT 1`).get() as Season | null;
}
```

- [ ] **Step 6: Run test**

Run: `npm test -- lib/__tests__/seasons.test.ts -t "getActiveSeason"`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add lib/db.ts lib/__tests__/seasons.test.ts
git -c commit.gpgsign=false commit -m "feat(db): season type + getActiveSeason/getDraftSeason use status enum"
```

---

## Task 3: `createSeason` — draft with auto number

**Files:**
- Modify: `lib/db.ts:132-140` (createSeason signature + body)
- Test: `lib/__tests__/seasons.test.ts`

- [ ] **Step 1: Add failing tests**

Append:

```typescript
describe('createSeason', () => {
  it('creates a draft with auto-assigned number = 1 when no seasons exist', async () => {
    const { createSeason } = await import('../db');
    const s = createSeason({ total_weeks: 5, games_per_week: 2 });
    expect(s.number).toBe(1);
    expect(s.status).toBe('draft');
    expect(s.total_weeks).toBe(5);
    expect(s.games_per_week).toBe(2);
    expect(s.planned_start_date).toBeNull();
    expect(s.started_at).toBeNull();
  });

  it('assigns number = MAX(number) + 1', async () => {
    const { getDb, createSeason } = await import('../db');
    getDb().prepare(`INSERT INTO seasons (number, status, total_weeks, games_per_week) VALUES (7, 'archived', 5, 2)`).run();
    const s = createSeason({ total_weeks: 5, games_per_week: 2 });
    expect(s.number).toBe(8);
  });

  it('accepts planned_start_date', async () => {
    const { createSeason } = await import('../db');
    const s = createSeason({ total_weeks: 5, games_per_week: 2, planned_start_date: '28/10/2026' });
    expect(s.planned_start_date).toBe('28/10/2026');
  });

  it('throws if a draft already exists', async () => {
    const { createSeason } = await import('../db');
    createSeason({ total_weeks: 5, games_per_week: 2 });
    expect(() => createSeason({ total_weeks: 5, games_per_week: 2 })).toThrow(/draft.*exists|already/i);
  });

  it('throws if an active season exists', async () => {
    const { getDb, createSeason } = await import('../db');
    getDb().prepare(`INSERT INTO seasons (number, status, total_weeks, games_per_week) VALUES (1, 'active', 5, 2)`).run();
    expect(() => createSeason({ total_weeks: 5, games_per_week: 2 })).toThrow(/active.*exists|already/i);
  });

  it('allows creation when only archived seasons exist', async () => {
    const { getDb, createSeason } = await import('../db');
    getDb().prepare(`INSERT INTO seasons (number, status, total_weeks, games_per_week) VALUES (1, 'archived', 5, 2)`).run();
    const s = createSeason({ total_weeks: 5, games_per_week: 2 });
    expect(s.number).toBe(2);
    expect(s.status).toBe('draft');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- lib/__tests__/seasons.test.ts -t "createSeason"`
Expected: FAIL (current `createSeason(number, totalRounds)` signature is wrong shape and writes to columns that no longer exist).

- [ ] **Step 3: Replace `createSeason`**

Replace lines around `lib/db.ts:132-140`:

```typescript
export type CreateSeasonInput = {
  total_weeks: number;
  games_per_week: number;
  planned_start_date?: string | null;
};

export function createSeason(input: CreateSeasonInput): Season {
  if (input.planned_start_date) assertDateFormat(input.planned_start_date);
  if (input.total_weeks < 1) throw new Error('total_weeks must be >= 1');
  if (input.games_per_week < 1) throw new Error('games_per_week must be >= 1');

  const db = getDb();
  return db.transaction(() => {
    const existing = db.prepare(`SELECT status FROM seasons WHERE status IN ('draft','active')`).get() as { status: string } | undefined;
    if (existing) throw new Error(`Cannot create season: a ${existing.status} season already exists`);

    const row = db.prepare(`SELECT COALESCE(MAX(number), 0) + 1 AS next FROM seasons`).get() as { next: number };
    const next = row.next;

    const result = db.prepare(
      `INSERT INTO seasons (number, status, total_weeks, games_per_week, planned_start_date)
       VALUES (?, 'draft', ?, ?, ?)`
    ).run(next, input.total_weeks, input.games_per_week, input.planned_start_date ?? null);

    return db.prepare('SELECT * FROM seasons WHERE id = ?').get(result.lastInsertRowid) as Season;
  })();
}
```

- [ ] **Step 4: Run test**

Run: `npm test -- lib/__tests__/seasons.test.ts -t "createSeason"`
Expected: PASS (all 6).

- [ ] **Step 5: Commit**

```bash
git add lib/db.ts lib/__tests__/seasons.test.ts
git -c commit.gpgsign=false commit -m "feat(db): createSeason builds drafts with auto-assigned number"
```

---

## Task 4: `updateDraftSeason`

**Files:**
- Modify: `lib/db.ts` (add fn after createSeason)
- Test: `lib/__tests__/seasons.test.ts`

- [ ] **Step 1: Add failing tests**

Append:

```typescript
describe('updateDraftSeason', () => {
  it('updates total_weeks, games_per_week, planned_start_date', async () => {
    const { createSeason, updateDraftSeason } = await import('../db');
    const s = createSeason({ total_weeks: 5, games_per_week: 2 });
    const updated = updateDraftSeason(s.id, { total_weeks: 6, games_per_week: 3, planned_start_date: '01/11/2026' });
    expect(updated.total_weeks).toBe(6);
    expect(updated.games_per_week).toBe(3);
    expect(updated.planned_start_date).toBe('01/11/2026');
  });

  it('accepts partial updates (only the supplied fields)', async () => {
    const { createSeason, updateDraftSeason } = await import('../db');
    const s = createSeason({ total_weeks: 5, games_per_week: 2, planned_start_date: '01/11/2026' });
    const updated = updateDraftSeason(s.id, { total_weeks: 7 });
    expect(updated.total_weeks).toBe(7);
    expect(updated.games_per_week).toBe(2);
    expect(updated.planned_start_date).toBe('01/11/2026');
  });

  it('rejects when status is not draft', async () => {
    const { getDb, updateDraftSeason } = await import('../db');
    const r = getDb().prepare(`INSERT INTO seasons (number, status, total_weeks, games_per_week) VALUES (1, 'active', 5, 2)`).run();
    expect(() => updateDraftSeason(Number(r.lastInsertRowid), { total_weeks: 9 })).toThrow(/draft|locked/i);
  });

  it('validates bounds', async () => {
    const { createSeason, updateDraftSeason } = await import('../db');
    const s = createSeason({ total_weeks: 5, games_per_week: 2 });
    expect(() => updateDraftSeason(s.id, { total_weeks: 0 })).toThrow(/total_weeks/);
    expect(() => updateDraftSeason(s.id, { games_per_week: 0 })).toThrow(/games_per_week/);
    expect(() => updateDraftSeason(s.id, { planned_start_date: '2026-11-01' })).toThrow(/DD\/MM\/YYYY/);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- lib/__tests__/seasons.test.ts -t "updateDraftSeason"`
Expected: FAIL — function doesn't exist.

- [ ] **Step 3: Implement `updateDraftSeason`**

Add immediately after `createSeason`:

```typescript
export type UpdateDraftSeasonInput = {
  total_weeks?: number;
  games_per_week?: number;
  planned_start_date?: string | null;
};

export function updateDraftSeason(id: number, input: UpdateDraftSeasonInput): Season {
  const db = getDb();
  return db.transaction(() => {
    const current = db.prepare('SELECT * FROM seasons WHERE id = ?').get(id) as Season | undefined;
    if (!current) throw new Error(`Season ${id} not found`);
    if (current.status !== 'draft') throw new Error(`Season ${id} is ${current.status}, config is locked`);

    if (input.total_weeks !== undefined && input.total_weeks < 1) throw new Error('total_weeks must be >= 1');
    if (input.games_per_week !== undefined && input.games_per_week < 1) throw new Error('games_per_week must be >= 1');
    if (input.planned_start_date) assertDateFormat(input.planned_start_date);

    const next = {
      total_weeks: input.total_weeks ?? current.total_weeks,
      games_per_week: input.games_per_week ?? current.games_per_week,
      planned_start_date: input.planned_start_date === undefined ? current.planned_start_date : input.planned_start_date,
    };

    db.prepare(
      `UPDATE seasons SET total_weeks = ?, games_per_week = ?, planned_start_date = ? WHERE id = ?`
    ).run(next.total_weeks, next.games_per_week, next.planned_start_date, id);

    return db.prepare('SELECT * FROM seasons WHERE id = ?').get(id) as Season;
  })();
}
```

- [ ] **Step 4: Run test**

Run: `npm test -- lib/__tests__/seasons.test.ts -t "updateDraftSeason"`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/db.ts lib/__tests__/seasons.test.ts
git -c commit.gpgsign=false commit -m "feat(db): updateDraftSeason gated by status=draft"
```

---

## Task 5: `activateSeason`

**Files:**
- Modify: `lib/db.ts`
- Test: `lib/__tests__/seasons.test.ts`

- [ ] **Step 1: Add failing tests**

Append:

```typescript
describe('activateSeason', () => {
  it('flips draft → active and stamps started_at', async () => {
    const { createSeason, activateSeason } = await import('../db');
    const s = createSeason({ total_weeks: 5, games_per_week: 2 });
    const activated = activateSeason(s.id);
    expect(activated.status).toBe('active');
    expect(activated.started_at).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('rejects when season is not in draft state', async () => {
    const { getDb, activateSeason } = await import('../db');
    const r = getDb().prepare(`INSERT INTO seasons (number, status, total_weeks, games_per_week) VALUES (1, 'archived', 5, 2)`).run();
    expect(() => activateSeason(Number(r.lastInsertRowid))).toThrow(/draft/i);
  });

  it('rejects when another active season exists', async () => {
    // Per spec, createSeason already prevents draft+active coexistence,
    // but activateSeason re-checks defensively in case of out-of-band inserts.
    const { getDb, activateSeason } = await import('../db');
    getDb().prepare(`INSERT INTO seasons (number, status, total_weeks, games_per_week) VALUES (1, 'active', 5, 2)`).run();
    const r = getDb().prepare(`INSERT INTO seasons (number, status, total_weeks, games_per_week) VALUES (2, 'draft', 5, 2)`).run();
    expect(() => activateSeason(Number(r.lastInsertRowid))).toThrow(/active/i);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- lib/__tests__/seasons.test.ts -t "activateSeason"`
Expected: FAIL — function doesn't exist.

- [ ] **Step 3: Implement `activateSeason`**

Add after `updateDraftSeason`:

```typescript
export function activateSeason(id: number): Season {
  const db = getDb();
  return db.transaction(() => {
    const current = db.prepare('SELECT * FROM seasons WHERE id = ?').get(id) as Season | undefined;
    if (!current) throw new Error(`Season ${id} not found`);
    if (current.status !== 'draft') throw new Error(`Season ${id} is ${current.status}, only drafts can be activated`);

    const otherActive = db.prepare(`SELECT id FROM seasons WHERE status = 'active' AND id != ?`).get(id) as { id: number } | undefined;
    if (otherActive) throw new Error(`Another season (id=${otherActive.id}) is already active`);

    db.prepare(`UPDATE seasons SET status = 'active', started_at = date('now') WHERE id = ?`).run(id);
    return db.prepare('SELECT * FROM seasons WHERE id = ?').get(id) as Season;
  })();
}
```

- [ ] **Step 4: Run test**

Run: `npm test -- lib/__tests__/seasons.test.ts -t "activateSeason"`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/db.ts lib/__tests__/seasons.test.ts
git -c commit.gpgsign=false commit -m "feat(db): activateSeason flips draft to active"
```

---

## Task 6: `deleteDraftSeason`

**Files:**
- Modify: `lib/db.ts`
- Test: `lib/__tests__/seasons.test.ts`

- [ ] **Step 1: Add failing tests**

Append:

```typescript
describe('deleteDraftSeason', () => {
  it('deletes a draft season', async () => {
    const { getDb, createSeason, deleteDraftSeason } = await import('../db');
    const s = createSeason({ total_weeks: 5, games_per_week: 2 });
    deleteDraftSeason(s.id);
    const row = getDb().prepare('SELECT * FROM seasons WHERE id = ?').get(s.id);
    expect(row).toBeUndefined();
  });

  it('rejects when status is not draft', async () => {
    const { getDb, deleteDraftSeason } = await import('../db');
    const r = getDb().prepare(`INSERT INTO seasons (number, status, total_weeks, games_per_week) VALUES (1, 'active', 5, 2)`).run();
    expect(() => deleteDraftSeason(Number(r.lastInsertRowid))).toThrow(/draft/i);
  });

  it('rejects when matchdays reference the season', async () => {
    const { getDb, createSeason, deleteDraftSeason } = await import('../db');
    const s = createSeason({ total_weeks: 5, games_per_week: 2 });
    getDb().prepare(
      `INSERT INTO matchdays (season_id, week_number, date) VALUES (?, 1, '01/11/2026')`
    ).run(s.id);
    expect(() => deleteDraftSeason(s.id)).toThrow(/matchday|week|reference/i);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- lib/__tests__/seasons.test.ts -t "deleteDraftSeason"`
Expected: FAIL — function doesn't exist.

- [ ] **Step 3: Implement `deleteDraftSeason`**

Add after `activateSeason`:

```typescript
export function deleteDraftSeason(id: number): void {
  const db = getDb();
  db.transaction(() => {
    const current = db.prepare('SELECT * FROM seasons WHERE id = ?').get(id) as Season | undefined;
    if (!current) throw new Error(`Season ${id} not found`);
    if (current.status !== 'draft') throw new Error(`Season ${id} is ${current.status}, only drafts can be deleted`);
    const refCount = db.prepare(`SELECT COUNT(*) AS n FROM matchdays WHERE season_id = ?`).get(id) as { n: number };
    if (refCount.n > 0) throw new Error(`Cannot delete: ${refCount.n} matchday(s) reference this season`);
    db.prepare('DELETE FROM seasons WHERE id = ?').run(id);
  })();
}
```

- [ ] **Step 4: Run test**

Run: `npm test -- lib/__tests__/seasons.test.ts -t "deleteDraftSeason"`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/db.ts lib/__tests__/seasons.test.ts
git -c commit.gpgsign=false commit -m "feat(db): deleteDraftSeason removes drafts safely"
```

---

## Task 7: Update `archiveSeason` to use status enum

**Files:**
- Modify: `lib/db.ts:142-147`
- Test: `lib/__tests__/seasons.test.ts`

- [ ] **Step 1: Add failing test**

Append:

```typescript
describe('archiveSeason', () => {
  it('flips active → archived, stamps ended_at, snapshots king/queen', async () => {
    const { getDb, createSeason, activateSeason, archiveSeason } = await import('../db');
    getDb().prepare(`INSERT INTO players (id, name, gender) VALUES ('king-1', 'King', 'male')`).run();
    getDb().prepare(`INSERT INTO players (id, name, gender) VALUES ('queen-1', 'Queen', 'female')`).run();
    const s = createSeason({ total_weeks: 5, games_per_week: 2 });
    activateSeason(s.id);
    archiveSeason(s.id, 'king-1', 'queen-1');
    const row = getDb().prepare('SELECT * FROM seasons WHERE id = ?').get(s.id) as any;
    expect(row.status).toBe('archived');
    expect(row.ended_at).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(row.king_player_id).toBe('king-1');
    expect(row.queen_player_id).toBe('queen-1');
  });
});
```

- [ ] **Step 2: Run test**

Run: `npm test -- lib/__tests__/seasons.test.ts -t "archiveSeason"`
Expected: FAIL — current archiveSeason writes `is_active = 0` (column gone) instead of `status`.

- [ ] **Step 3: Update `archiveSeason`**

Replace lines around `lib/db.ts:142-147`:

```typescript
export function archiveSeason(seasonId: number, kingId: string | null, queenId: string | null): void {
  getDb().prepare(
    `UPDATE seasons SET status = 'archived', ended_at = date('now'),
       king_player_id = ?, queen_player_id = ? WHERE id = ?`
  ).run(kingId, queenId, seasonId);
}
```

- [ ] **Step 4: Run test**

Run: `npm test -- lib/__tests__/seasons.test.ts -t "archiveSeason"`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/db.ts lib/__tests__/seasons.test.ts
git -c commit.gpgsign=false commit -m "feat(db): archiveSeason writes status enum"
```

---

## Task 8: `createMatchdayWithMatches` — use season.games_per_week + guard active

**Files:**
- Modify: `lib/db.ts:225-251`, also `Matchday` type at line ~190
- Test: `lib/__tests__/seasons.test.ts`

- [ ] **Step 1: Add failing tests**

Append:

```typescript
describe('createMatchdayWithMatches', () => {
  it('inserts exactly games_per_week matches', async () => {
    const { getDb, createSeason, activateSeason, createMatchdayWithMatches } = await import('../db');
    const s = createSeason({ total_weeks: 5, games_per_week: 3 });
    activateSeason(s.id);
    const { matches } = createMatchdayWithMatches({
      season_id: s.id, week_number: 1, date: '01/11/2026', time: '17:00', venue: 'Sân Hồ Tây', notes: null,
    });
    expect(matches).toHaveLength(3);
  });

  it('throws if season is not active (draft)', async () => {
    const { createSeason, createMatchdayWithMatches } = await import('../db');
    const s = createSeason({ total_weeks: 5, games_per_week: 2 });
    expect(() => createMatchdayWithMatches({
      season_id: s.id, week_number: 1, date: '01/11/2026', time: '17:00', venue: 'Sân Hồ Tây', notes: null,
    })).toThrow(/active/i);
  });

  it('throws if season is archived', async () => {
    const { getDb, createMatchdayWithMatches } = await import('../db');
    const r = getDb().prepare(`INSERT INTO seasons (number, status, total_weeks, games_per_week) VALUES (1, 'archived', 5, 2)`).run();
    expect(() => createMatchdayWithMatches({
      season_id: Number(r.lastInsertRowid), week_number: 1, date: '01/11/2026', time: '17:00', venue: 'Sân Hồ Tây', notes: null,
    })).toThrow(/active/i);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- lib/__tests__/seasons.test.ts -t "createMatchdayWithMatches"`
Expected: FAIL — type still has `round_number`, function takes `matchCount = 2`, no season guard.

- [ ] **Step 3: Update `Matchday` type**

Replace around `lib/db.ts:190-200`:

```typescript
export type Matchday = {
  id: number;
  season_id: number;
  week_number: number;
  date: string;
  time: string;
  venue: string;
  notes: string | null;
  status: 'upcoming' | 'completed' | 'postponed' | 'cancelled';
};
```

- [ ] **Step 4: Update `createMatchdayWithMatches`**

Replace lines around `lib/db.ts:225-251`:

```typescript
export function createMatchdayWithMatches(
  data: Omit<Matchday, 'id' | 'status'>,
): { matchday: Matchday; matches: Match[] } {
  assertDateFormat(data.date);
  assertTimeFormat(data.time);
  const db = getDb();
  return db.transaction(() => {
    const season = db.prepare('SELECT * FROM seasons WHERE id = ?').get(data.season_id) as Season | undefined;
    if (!season) throw new Error(`Season ${data.season_id} not found`);
    if (season.status !== 'active') throw new Error(`Cannot create matchday: season is ${season.status}, must be active`);

    const result = db.prepare(`
      INSERT INTO matchdays (season_id, week_number, date, time, venue, notes, status)
      VALUES (?, ?, ?, ?, ?, ?, 'upcoming')
    `).run(data.season_id, data.week_number, data.date, data.time, data.venue, data.notes ?? null);

    const matchday = db.prepare('SELECT * FROM matchdays WHERE id = ?').get(result.lastInsertRowid) as Matchday;

    const insertMatch = db.prepare(`
      INSERT INTO matches (matchday_id, match_number, status) VALUES (?, ?, 'upcoming')
    `);
    const matches: Match[] = [];
    for (let i = 1; i <= season.games_per_week; i++) {
      const r = insertMatch.run(matchday.id, i);
      matches.push(db.prepare('SELECT * FROM matches WHERE id = ?').get(r.lastInsertRowid) as Match);
    }
    return { matchday, matches };
  })();
}
```

- [ ] **Step 5: Update the matchdays API route** (otherwise it breaks — currently passes a 2nd arg that the new signature rejects)

Replace `app/api/matchdays/route.ts` entirely:

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { getActiveSeason, createMatchdayWithMatches } from '@/lib/db';

export async function POST(req: NextRequest) {
  if (!(await getSession())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const season = getActiveSeason();
  if (!season) return NextResponse.json({ error: 'No active season' }, { status: 400 });

  const weekNumber = Number(body.week_number);
  if (!Number.isFinite(weekNumber)) {
    return NextResponse.json({ error: 'week_number required' }, { status: 400 });
  }

  try {
    const result = createMatchdayWithMatches({
      season_id: season.id,
      week_number: weekNumber,
      date: String(body.date),
      time: String(body.time ?? '17:00'),
      venue: String(body.venue ?? 'Sân Hồ Tây'),
      notes: body.notes ?? null,
    });
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Unknown' }, { status: 400 });
  }
}
```

- [ ] **Step 6: Run test + typecheck**

```bash
npm test -- lib/__tests__/seasons.test.ts -t "createMatchdayWithMatches"
npx tsc --noEmit
```

`tsc` will still fail in many UI files because they reference `round_number` on the `Matchday` type — that's fixed in Task 9. The seasons tests should PASS.

- [ ] **Step 7: Commit**

```bash
git add lib/db.ts lib/__tests__/seasons.test.ts app/api/matchdays/route.ts
git -c commit.gpgsign=false commit -m "feat(db,api): matchday creation reads games_per_week + guards active"
```

---

## Task 9: Rename sweep — `round_number`/`total_rounds`/`is_active` across app/ + components/

**Goal:** mechanical rename of all structural references (TS property names, form field names, API body keys). Pure text strings (`VÒNG` etc.) are handled in Task 18.

**Files (all touched in this task — verify with grep before/after):**
- `lib/db.ts` — queries in `getMatchdays`, `getMatchesForSeason`, `getPlayerMatchLog`, `getSeasonLeaderboard`; returned column types
- `app/page.tsx:48,56,77`
- `app/admin/lich-tran/page.tsx:14,15,22`
- `app/admin/lich-tran/them/page.tsx:24,52`
- `app/admin/lich-tran/[matchdayId]/sua/page.tsx:28`
- `app/admin/lich-tran/[matchdayId]/sua/RosterEditor.tsx:13`
- `app/admin/lich-tran/layout.tsx:25`
- `app/admin/ghi-tran/page.tsx:29`
- `app/admin/ghi-tran/layout.tsx:22`
- `app/admin/ghi-tran/[matchId]/page.tsx:24`
- `app/admin/tran-dau/[matchId]/track/page.tsx:22`
- `app/admin/mua-giai/layout.tsx:24,26,27` (also `is_active` here)
- `app/admin/mua-giai/[seasonId]/page.tsx:27,31,32,38,50,51,55,58` (Task 16 then rewrites the whole file — for this task just satisfy the typechecker by aligning property names; the body gets fully replaced later)
- `app/dia-thu/[id]/page.tsx:23`
- `app/tran-dau/page.tsx:15`
- `components/MatchdayCard.tsx:14,28`
- `components/MatchOverview.tsx:16,41`
- `components/PlayerProfile.tsx:8,114,156`

- [ ] **Step 1: `lib/db.ts` query rename**

Run: `grep -n "round_number" lib/db.ts`. Replace every hit with `week_number`. This includes:
- `ORDER BY` clauses in `getMatchdays`, `getMatchesForSeason`, `getPlayerMatchLog`
- The returned TS shape annotations like `(Match & { round_number: number; date: string })[]` → `week_number: number`
- Any SELECT alias `md.round_number` → `md.week_number`

- [ ] **Step 2: Component / page TS property rename**

For each file in the list above, replace `m.round_number` → `m.week_number`, `md.round_number` → `md.week_number`, `g.round_number` → `g.week_number`, `l.round_number` → `l.week_number`, and the corresponding type declarations.

Specific cases:
- `app/admin/lich-tran/them/page.tsx:24,52` — form posts `round_number`; rename the form field `name` AND the body key to `week_number`. This pairs with the API route change in Task 8 Step 5.
- `app/admin/tran-dau/[matchId]/track/page.tsx:22` — `roundNumber: matchday?.round_number ?? 0` → `roundNumber: matchday?.week_number ?? 0`. (The local prop name `roundNumber` stays, only the source field changes.)

- [ ] **Step 3: `total_rounds` rename**

Run: `grep -rn "total_rounds" app/ components/`. Replace every hit with `total_weeks`. Specific hits:
- `app/page.tsx:77`
- `app/admin/lich-tran/page.tsx:22`
- `app/admin/mua-giai/layout.tsx:24`
- `app/admin/mua-giai/[seasonId]/page.tsx:38,50,51,55`

`app/api/seasons/route.ts:7-8` and `app/admin/mua-giai/SeasonActions.tsx:13` still reference `total_rounds` but they get fully rewritten in Tasks 11 / 12 — leave them for now or delete the lines if it stops the typecheck.

- [ ] **Step 4: `is_active` rename**

Run: `grep -rn "\bis_active\b" app/ components/`. Replace each read of `season.is_active` / `s.is_active` with `season.status === 'active'` / `s.status === 'active'`.

Specific files:
- `app/admin/mua-giai/[seasonId]/page.tsx:27,31,32,55,58` — temporary fix to typecheck; whole file gets rewritten in Task 16.
- `app/admin/mua-giai/layout.tsx:26-27` — temporary fix; chip rendering gets rewritten in Task 17.

- [ ] **Step 5: Verify with grep**

```bash
grep -rn "round_number\|total_rounds\|\bis_active\b" lib/ app/ components/
```

Expected output: only hits inside `lib/__tests__/seasons.test.ts` (the migration test deliberately builds the v1 schema) and the two callsites flagged in Step 3 (`app/api/seasons/route.ts`, `app/admin/mua-giai/SeasonActions.tsx`) which get rewritten in later tasks. Nothing else.

- [ ] **Step 6: Run full test suite + typecheck**

```bash
npm test
npx tsc --noEmit
```

Expected: tests pass except for the `points.test.ts` fixture (fixed in Task 10). `tsc` clean.

- [ ] **Step 7: Commit**

```bash
git add lib/ app/ components/
git -c commit.gpgsign=false commit -m "refactor: rename round_number/total_rounds/is_active across app + components"
```

---

## Task 10: Fix legacy callers — seed + points fixture

**Files:**
- Modify: `lib/seed.ts:10`
- Modify: `lib/__tests__/points.test.ts:164`

- [ ] **Step 1: Update seed**

Read `lib/seed.ts`. Apply three edits:

1. Replace the import line at the top:

```typescript
import { getDb, createSeason, activateSeason, upsertPlayer, createMatchdayWithMatches, bulkSeedMatchResults } from './db';
```

2. Replace line 10 (`const season = createSeason(1, 8);`) with:

```typescript
const draft = createSeason({ total_weeks: 5, games_per_week: 2 });
const season = activateSeason(draft.id);
```

3. The three `createMatchdayWithMatches` calls currently pass `round_number: N` and a second `2` arg. Rewrite each to use `week_number` and drop the 2nd arg (games count now comes from `season.games_per_week`):

```typescript
const r1 = createMatchdayWithMatches(
  { season_id: season.id, week_number: 1, date: '28/10/2026', time: '17:00', venue: 'Sân Hồ Tây', notes: null },
);
// ...
const r2 = createMatchdayWithMatches(
  { season_id: season.id, week_number: 2, date: '04/11/2026', time: '17:00', venue: 'Sân Hồ Tây', notes: null },
);
// ...
createMatchdayWithMatches(
  { season_id: season.id, week_number: 3, date: '11/11/2026', time: '17:00', venue: 'Sân Hồ Tây', notes: null },
);
```

- [ ] **Step 2: Update points test fixture**

Replace `lib/__tests__/points.test.ts:164`:

Old:
```sql
INSERT INTO seasons (number, total_rounds, is_active) VALUES (1, 8, 1);
```

New:
```sql
INSERT INTO seasons (number, total_weeks, games_per_week, status) VALUES (1, 5, 2, 'active');
```

Apply the same change to any other raw `INSERT INTO seasons` in test files — grep first:

```bash
grep -rn "INSERT INTO seasons" lib/__tests__/
```

- [ ] **Step 3: Update any `round_number` in test fixtures**

```bash
grep -rn "round_number" lib/__tests__/
```

Replace with `week_number` everywhere except the migration test in `seasons.test.ts` that intentionally builds the v1 schema.

- [ ] **Step 4: Run full test suite**

```bash
npm test
npx tsc --noEmit
```

Expected: all tests PASS, no type errors.

- [ ] **Step 5: Commit**

```bash
git add lib/seed.ts lib/__tests__/points.test.ts
git -c commit.gpgsign=false commit -m "fix(tests,seed): adopt new season API + week_number column"
```

---

## Task 11: Update existing seasons API route + add per-id routes

**Files:**
- Modify: `app/api/seasons/route.ts`
- Create: `app/api/seasons/[id]/route.ts`
- Create: `app/api/seasons/[id]/activate/route.ts`
- Create: `app/api/seasons/[id]/archive/route.ts`

- [ ] **Step 1: Rewrite `app/api/seasons/route.ts`**

Replace the entire file:

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { createSeason } from '@/lib/db';

export async function POST(req: NextRequest) {
  if (!(await getSession())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const total_weeks = Number(body.total_weeks ?? 5);
  const games_per_week = Number(body.games_per_week ?? 2);
  const planned_start_date = body.planned_start_date ?? null;
  try {
    const season = createSeason({ total_weeks, games_per_week, planned_start_date });
    return NextResponse.json(season, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    const status = /already exists/i.test(message) ? 409 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
```

- [ ] **Step 2: Create `app/api/seasons/[id]/route.ts`**

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { updateDraftSeason, deleteDraftSeason } from '@/lib/db';

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, { params }: Ctx) {
  if (!(await getSession())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const patch: Parameters<typeof updateDraftSeason>[1] = {};
  if (body.total_weeks !== undefined) patch.total_weeks = Number(body.total_weeks);
  if (body.games_per_week !== undefined) patch.games_per_week = Number(body.games_per_week);
  if (body.planned_start_date !== undefined) patch.planned_start_date = body.planned_start_date || null;
  try {
    const season = updateDraftSeason(Number(id), patch);
    return NextResponse.json(season);
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Unknown error' }, { status: 400 });
  }
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  if (!(await getSession())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  try {
    deleteDraftSeason(Number(id));
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Unknown error' }, { status: 400 });
  }
}
```

- [ ] **Step 3: Create `app/api/seasons/[id]/activate/route.ts`**

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { activateSeason } from '@/lib/db';

type Ctx = { params: Promise<{ id: string }> };

export async function POST(_req: NextRequest, { params }: Ctx) {
  if (!(await getSession())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  try {
    const season = activateSeason(Number(id));
    return NextResponse.json(season);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    const status = /already active/i.test(message) ? 409 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
```

- [ ] **Step 4: Create `app/api/seasons/[id]/archive/route.ts`**

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { archiveSeason } from '@/lib/db';

type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, { params }: Ctx) {
  if (!(await getSession())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const kingId = body.kingId ?? null;
  const queenId = body.queenId ?? null;
  try {
    archiveSeason(Number(id), kingId, queenId);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Unknown error' }, { status: 400 });
  }
}
```

- [ ] **Step 5: Typecheck + smoke**

```bash
npx tsc --noEmit
npm run lint
```

Expected: clean.

Manual smoke (start dev server in another terminal: `npm run dev`):

```bash
# Replace COOKIE with the value of huc_admin cookie after logging in via /admin/login
curl -sS -X POST http://localhost:3000/api/seasons \
  -H 'Content-Type: application/json' \
  -H "Cookie: huc_admin=ok" \
  -d '{"total_weeks":6,"games_per_week":2,"planned_start_date":"01/11/2026"}'
# Expected: 201 with the created draft
```

- [ ] **Step 6: Commit**

```bash
git add app/api/seasons
git -c commit.gpgsign=false commit -m "feat(api): season CRUD + activate/archive routes"
```

---

## Task 12: Re-purpose `SeasonActions.tsx` — POST defaults, route to draft

**Files:**
- Modify: `app/admin/mua-giai/SeasonActions.tsx`

- [ ] **Step 1: Replace file contents**

Replace `app/admin/mua-giai/SeasonActions.tsx` entirely:

```typescript
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AdminButton } from '@/components/admin/AdminShell';

export default function SeasonActions({ nextNumber }: { nextNumber: number }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function startDraft() {
    setLoading(true);
    setError(null);
    const res = await fetch('/api/seasons', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ total_weeks: 5, games_per_week: 2 }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({ error: 'Request failed' }));
      setError(data.error ?? 'Request failed');
      setLoading(false);
      return;
    }
    const season = await res.json();
    router.push(`/admin/mua-giai/${season.id}`);
    router.refresh();
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <AdminButton variant="ink" size="sm" onClick={startDraft}
        icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14"/><path d="M12 5l7 7-7 7"/></svg>}>
        {loading ? 'Đang tạo…' : `Chuẩn bị Mùa ${nextNumber}`}
      </AdminButton>
      {error && <div className="font-sans text-xs font-bold text-red-600">{error}</div>}
    </div>
  );
}
```

- [ ] **Step 2: Typecheck**

```bash
npx tsc --noEmit
```

- [ ] **Step 3: Commit**

```bash
git add app/admin/mua-giai/SeasonActions.tsx
git -c commit.gpgsign=false commit -m "feat(admin): SeasonActions creates draft and routes to detail"
```

---

## Task 13: `SeasonDraftForm` component

**Files:**
- Create: `app/admin/mua-giai/[seasonId]/SeasonDraftForm.tsx`

- [ ] **Step 1: Create the component**

```typescript
'use client';

import { useState, FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { AdminButton } from '@/components/admin/AdminShell';
import type { Season } from '@/lib/db';

export default function SeasonDraftForm({ season }: { season: Season }) {
  const router = useRouter();
  const [totalWeeks, setTotalWeeks] = useState(String(season.total_weeks));
  const [gamesPerWeek, setGamesPerWeek] = useState(String(season.games_per_week));
  const [plannedDate, setPlannedDate] = useState(season.planned_start_date ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    setError(null);
    const res = await fetch(`/api/seasons/${season.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        total_weeks: Number(totalWeeks),
        games_per_week: Number(gamesPerWeek),
        planned_start_date: plannedDate.trim() || null,
      }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({ error: 'Save failed' }));
      setError(data.error ?? 'Save failed');
      setSaving(false);
      return;
    }
    setSaved(true);
    setSaving(false);
    router.refresh();
  }

  const inputClass = 'w-full rounded-lg border-2 border-ink-900 bg-white px-3 py-2 font-num text-base font-bold shadow-[0_2px_0_var(--color-ink-900)] focus:outline-none focus:ring-2 focus:ring-green-500';
  const labelClass = 'mb-1 block font-sans text-[11px] font-extrabold uppercase tracking-wider text-ink-500';

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <label className={labelClass} htmlFor="total_weeks">Số tuần</label>
        <input id="total_weeks" type="number" min={1} required value={totalWeeks}
          onChange={e => setTotalWeeks(e.target.value)} className={inputClass} />
      </div>
      <div>
        <label className={labelClass} htmlFor="games_per_week">Số trận / tuần</label>
        <input id="games_per_week" type="number" min={1} required value={gamesPerWeek}
          onChange={e => setGamesPerWeek(e.target.value)} className={inputClass} />
      </div>
      <div>
        <label className={labelClass} htmlFor="planned_start_date">Ngày bắt đầu dự kiến (DD/MM/YYYY)</label>
        <input id="planned_start_date" type="text" placeholder="28/10/2026" value={plannedDate}
          onChange={e => setPlannedDate(e.target.value)} className={inputClass} />
      </div>
      {error && <div className="font-sans text-xs font-bold text-red-600">{error}</div>}
      {saved && !error && <div className="font-sans text-xs font-bold text-green-700">Đã lưu</div>}
      <AdminButton variant="ink" size="sm" disabled={saving}>
        {saving ? 'Đang lưu…' : 'Lưu'}
      </AdminButton>
    </form>
  );
}
```

- [ ] **Step 2: Typecheck**

```bash
npx tsc --noEmit
```

- [ ] **Step 3: Commit**

```bash
git add app/admin/mua-giai/[seasonId]/SeasonDraftForm.tsx
git -c commit.gpgsign=false commit -m "feat(admin): SeasonDraftForm edits draft config"
```

---

## Task 14: `ActivateSeasonButton` + `DeleteDraftButton`

**Files:**
- Create: `app/admin/mua-giai/[seasonId]/ActivateSeasonButton.tsx`
- Create: `app/admin/mua-giai/[seasonId]/DeleteDraftButton.tsx`

- [ ] **Step 1: Create `ActivateSeasonButton.tsx`**

```typescript
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AdminButton } from '@/components/admin/AdminShell';

export default function ActivateSeasonButton({ seasonId, seasonNumber }: { seasonId: number; seasonNumber: number }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function activate() {
    if (!confirm(`Khoá cấu hình và bắt đầu Mùa ${seasonNumber}?`)) return;
    setLoading(true);
    setError(null);
    const res = await fetch(`/api/seasons/${seasonId}/activate`, { method: 'POST' });
    if (!res.ok) {
      const data = await res.json().catch(() => ({ error: 'Activation failed' }));
      setError(data.error ?? 'Activation failed');
      setLoading(false);
      return;
    }
    router.refresh();
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <AdminButton variant="green" size="sm" onClick={activate} disabled={loading}>
        {loading ? 'Đang khoá…' : 'Bắt đầu mùa'}
      </AdminButton>
      {error && <div className="font-sans text-xs font-bold text-red-600">{error}</div>}
    </div>
  );
}
```

- [ ] **Step 2: Create `DeleteDraftButton.tsx`**

```typescript
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function DeleteDraftButton({ seasonId, seasonNumber }: { seasonId: number; seasonNumber: number }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function remove() {
    if (!confirm(`Xoá bản nháp Mùa ${seasonNumber}?`)) return;
    setLoading(true);
    const res = await fetch(`/api/seasons/${seasonId}`, { method: 'DELETE' });
    if (!res.ok) {
      const data = await res.json().catch(() => ({ error: 'Delete failed' }));
      alert(data.error ?? 'Delete failed');
      setLoading(false);
      return;
    }
    router.push('/admin/mua-giai');
    router.refresh();
  }

  return (
    <button onClick={remove} disabled={loading}
      className="font-sans text-xs font-extrabold uppercase tracking-wider text-red-600 underline disabled:opacity-50">
      {loading ? 'Đang xoá…' : 'Xoá bản nháp'}
    </button>
  );
}
```

- [ ] **Step 3: Typecheck**

```bash
npx tsc --noEmit
```

- [ ] **Step 4: Commit**

```bash
git add app/admin/mua-giai/[seasonId]/ActivateSeasonButton.tsx app/admin/mua-giai/[seasonId]/DeleteDraftButton.tsx
git -c commit.gpgsign=false commit -m "feat(admin): activate + delete-draft buttons"
```

---

## Task 15: Update `mua-giai/page.tsx` redirects

**Files:**
- Modify: `app/admin/mua-giai/page.tsx`

- [ ] **Step 1: Replace the file**

```typescript
import { requireAdmin } from '@/lib/auth';
import { getActiveSeason, getDraftSeason, getAllSeasons } from '@/lib/db';
import { redirect } from 'next/navigation';
import { SectionHead } from '@/components/admin/AdminShell';
import { EmptyDetailPane } from '@/components/admin/ListRail';
import SeasonActions from './SeasonActions';

export const dynamic = 'force-dynamic';

export default async function SeasonsPage() {
  await requireAdmin();
  const active = getActiveSeason();
  if (active) redirect(`/admin/mua-giai/${active.id}`);
  const draft = getDraftSeason();
  if (draft) redirect(`/admin/mua-giai/${draft.id}`);

  const all = getAllSeasons();
  const nextNumber = (all[0]?.number ?? 0) + 1;

  return (
    <>
      <div className="px-4 pt-5 lg:hidden">
        <SectionHead eyebrow="QUẢN LÝ MÙA" title="Mùa giải" />
        <div className="mb-5 rounded-2xl border-2 border-ink-900 bg-green-500 p-4 text-white shadow-[0_4px_0_var(--color-ink-900)]">
          <div className="font-display text-xl font-black italic leading-none tracking-tight">Chuẩn bị Mùa {nextNumber}.</div>
          <div className="mt-1 font-sans text-xs font-semibold leading-snug opacity-95">Đặt số tuần, số trận / tuần, ngày dự kiến.</div>
          <div className="mt-3"><SeasonActions nextNumber={nextNumber} /></div>
        </div>
      </div>
      <EmptyDetailPane>{all.length === 0 ? 'Chưa có mùa nào — chuẩn bị Mùa 1 trên thanh bên.' : 'Mùa hiện tại đã lưu trữ — chuẩn bị mùa mới.'}</EmptyDetailPane>
    </>
  );
}
```

- [ ] **Step 2: Typecheck + dev smoke**

```bash
npx tsc --noEmit
```

Manual: visit `/admin/mua-giai` with no active+draft season — should render the "Chuẩn bị" card.

- [ ] **Step 3: Commit**

```bash
git add app/admin/mua-giai/page.tsx
git -c commit.gpgsign=false commit -m "feat(admin): mua-giai index redirects draft + active"
```

---

## Task 16: Branch `mua-giai/[seasonId]/page.tsx` on status

**Files:**
- Modify: `app/admin/mua-giai/[seasonId]/page.tsx`

- [ ] **Step 1: Replace the file**

```typescript
import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/auth';
import { getAllSeasons, getMatchdays } from '@/lib/db';
import { AdminChip, SectionHead } from '@/components/admin/AdminShell';
import SeasonActions from '../SeasonActions';
import SeasonDraftForm from './SeasonDraftForm';
import ActivateSeasonButton from './ActivateSeasonButton';
import DeleteDraftButton from './DeleteDraftButton';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

export default async function SeasonDetailPage({ params }: { params: Promise<{ seasonId: string }> }) {
  await requireAdmin();
  const { seasonId } = await params;
  const id = Number(seasonId);
  const seasons = getAllSeasons();
  const season = seasons.find(s => s.id === id);
  if (!season) notFound();

  const matchdays = getMatchdays(season.id);
  const completed = matchdays.filter(m => m.status === 'completed').length;

  const eyebrow = season.status === 'draft' ? 'CHUẨN BỊ' : season.status === 'active' ? 'ĐANG DIỄN RA' : 'ĐÃ LƯU TRỮ';
  const chipVariant = season.status === 'draft' ? 'paper' : season.status === 'active' ? 'green' : 'paper';
  const chipLabel = season.status === 'draft' ? 'NHÁP' : season.status === 'active' ? 'ĐANG' : 'LƯU TRỮ';

  return (
    <div className="px-4 pt-5 lg:px-6">
      <Link href="/admin/mua-giai" className="mb-3 inline-flex items-center gap-1.5 font-sans text-[12px] font-extrabold uppercase tracking-wider text-ink-500 no-underline lg:hidden">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
        Mùa giải
      </Link>
      <SectionHead eyebrow={eyebrow} title={`Mùa ${season.number}`} />

      <div className="relative mb-5 overflow-hidden rounded-2xl border-2 border-ink-900 bg-white p-5 shadow-[0_4px_0_var(--color-ink-900)]">
        <div className="absolute right-3.5 top-3.5">
          <AdminChip variant={chipVariant}>{chipLabel}</AdminChip>
        </div>

        {season.status === 'draft' ? (
          <div className="mt-2 space-y-5">
            <SeasonDraftForm season={season} />
            <div className="flex flex-wrap items-center gap-3 border-t-2 border-ink-100 pt-4">
              <ActivateSeasonButton seasonId={season.id} seasonNumber={season.number} />
              <DeleteDraftButton seasonId={season.id} seasonNumber={season.number} />
            </div>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-1">
              <div>
                <div className="font-num text-2xl font-black italic leading-none text-ink-900">
                  {completed}<span className="font-bold text-ink-300">/{season.total_weeks}</span>
                </div>
                <div className="mt-1 font-sans text-[9px] font-extrabold uppercase tracking-wider text-ink-500">TUẦN</div>
              </div>
              <div>
                <div className="font-num text-2xl font-black italic leading-none text-ink-900">{season.started_at ?? '—'}</div>
                <div className="mt-1 font-sans text-[9px] font-extrabold uppercase tracking-wider text-ink-500">BẮT ĐẦU</div>
              </div>
            </div>
            <div className="mt-4">
              <div className="relative h-3.5 overflow-hidden rounded-full border-2 border-ink-900 bg-green-050">
                <div
                  className={`absolute inset-y-0 left-0 bg-green-500 ${completed < season.total_weeks ? 'border-r-2 border-ink-900' : ''}`}
                  style={{ width: `${Math.min(100, (completed / season.total_weeks) * 100)}%` }}
                />
              </div>
              <div className="mt-1.5 font-sans text-[11px] font-bold text-ink-500">
                {season.status === 'active' ? `Còn ${season.total_weeks - completed} tuần nữa` : `Kết thúc ${season.ended_at ?? '?'}`}
              </div>
            </div>
            <dl className="mt-4 grid grid-cols-3 gap-2 border-t-2 border-ink-100 pt-3 font-sans text-[11px]">
              <div><dt className="font-extrabold uppercase tracking-wider text-ink-500">Tuần</dt><dd className="font-num text-base font-black">{season.total_weeks}</dd></div>
              <div><dt className="font-extrabold uppercase tracking-wider text-ink-500">Trận / tuần</dt><dd className="font-num text-base font-black">{season.games_per_week}</dd></div>
              <div><dt className="font-extrabold uppercase tracking-wider text-ink-500">Ngày dự kiến</dt><dd className="font-num text-base font-black">{season.planned_start_date ?? '—'}</dd></div>
            </dl>
            {season.status === 'archived' && (
              <div className="mt-4">
                <SeasonActions nextNumber={season.number + 1} />
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Typecheck**

```bash
npx tsc --noEmit
```

- [ ] **Step 3: Commit**

```bash
git add app/admin/mua-giai/[seasonId]/page.tsx
git -c commit.gpgsign=false commit -m "feat(admin): season detail branches on status"
```

---

## Task 17: Sidebar — `NHÁP` chip in `layout.tsx`

**Files:**
- Modify: `app/admin/mua-giai/layout.tsx`

- [ ] **Step 1: Replace the file**

After Task 9, the file already uses `s.total_weeks` and `s.status === 'active'`. Now do the full rewrite to add draft sorting + NHÁP chip:

```typescript
import { requireAdmin } from '@/lib/auth';
import { getAllSeasons, type Season } from '@/lib/db';
import { AdminShell, AdminChip } from '@/components/admin/AdminShell';
import { ListRail, ListRailItem } from '@/components/admin/ListRail';

export const dynamic = 'force-dynamic';

function statusRank(s: Season): number {
  if (s.status === 'draft') return 0;
  if (s.status === 'active') return 1;
  return 2;
}

export default async function MuaGiaiLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  const seasons = [...getAllSeasons()].sort((a, b) => statusRank(a) - statusRank(b) || b.number - a.number);

  return (
    <AdminShell>
      <div className="flex">
        <ListRail>
          {seasons.map(s => {
            const chipVariant = s.status === 'active' ? 'green' : 'paper';
            const chipLabel = s.status === 'active' ? 'ĐANG' : s.status === 'draft' ? 'NHÁP' : 'LƯU TRỮ';
            return (
              <ListRailItem key={s.id} href={`/admin/mua-giai/${s.id}`}>
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-md border-2 border-current bg-white/10 font-num text-[15px] font-black italic leading-none">
                    {s.number}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-sans text-[12px] font-extrabold tracking-tight">Mùa {s.number}</div>
                    <div className="mt-0.5 font-sans text-[10px] font-bold opacity-80">{s.total_weeks} tuần · {s.games_per_week}/tuần</div>
                  </div>
                  <AdminChip variant={chipVariant}>{chipLabel}</AdminChip>
                </div>
              </ListRailItem>
            );
          })}
          {seasons.length === 0 && (
            <div className="px-3 py-6 text-center font-sans text-[12px] font-medium text-ink-500">
              Chưa có mùa nào.
            </div>
          )}
        </ListRail>
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </AdminShell>
  );
}
```

- [ ] **Step 2: Typecheck**

```bash
npx tsc --noEmit
```

- [ ] **Step 3: Commit**

```bash
git add app/admin/mua-giai/layout.tsx
git -c commit.gpgsign=false commit -m "feat(admin): sidebar shows NHÁP chip + pins draft on top"
```

---

## Task 18: Vietnamese copy sweep — `VÒNG` / `Vòng` → `TUẦN` / `Tuần`

Display strings only — TS property names were already renamed in Task 9.

**Files + exact replacements:**

| File:line | Old text | New text |
|---|---|---|
| `app/page.tsx:77` | `VÒNG ${completed.length}/${season.total_weeks}` | `TUẦN ${completed.length}/${season.total_weeks}` |
| `app/admin/lich-tran/page.tsx:22` | `${past.length}/${season.total_weeks} VÒNG` | `${past.length}/${season.total_weeks} TUẦN` |
| `app/admin/lich-tran/page.tsx:41` | `Vòng {m.week_number}` | `Tuần {m.week_number}` |
| `app/admin/lich-tran/them/page.tsx:52` | `label="VÒNG SỐ" name="week_number"` | `label="TUẦN SỐ" name="week_number"` |
| `app/admin/lich-tran/[matchdayId]/sua/page.tsx:28` | `` `VÒNG ${matchday.week_number} · ${formatMatchdayDate(matchday.date)}` `` | `` `TUẦN ${matchday.week_number} · ${formatMatchdayDate(matchday.date)}` `` |
| `app/admin/ghi-tran/page.tsx:29` | `Vòng {m.week_number} · Trận {m.match_number}` | `Tuần {m.week_number} · Trận {m.match_number}` |
| `app/admin/ghi-tran/layout.tsx:22` | `Vòng {m.week_number} · Trận {m.match_number}` | `Tuần {m.week_number} · Trận {m.match_number}` |
| `app/admin/ghi-tran/[matchId]/page.tsx:24` | `` `VÒNG ${matchday?.week_number ?? '—'} · TRẬN ${match.match_number}` `` | `` `TUẦN ${matchday?.week_number ?? '—'} · TRẬN ${match.match_number}` `` |
| `components/MatchdayCard.tsx:28` | `VÒNG {matchday.week_number} · …` | `TUẦN {matchday.week_number} · …` |
| `components/MatchOverview.tsx:41` | `VÒNG {matchday.week_number} · TRẬN {match.match_number} · …` | `TUẦN {matchday.week_number} · TRẬN {match.match_number} · …` |
| `components/PlayerProfile.tsx:156` | `VÒNG {g.week_number} · T{g.match_number}` | `TUẦN {g.week_number} · T{g.match_number}` |

Note: `Tuần` (capital T) was already used in some places earlier in the plan (e.g. Task 16's locked summary dt). Keep capitalisation consistent with the surrounding header convention (all-caps for eyebrow strings, title-case for inline text).

- [ ] **Step 1: Apply each replacement above**

Use Edit tool, one line at a time. After each, verify the surrounding context still parses (no stray `Vòng ` left as a label prefix to a `week_number` value).

- [ ] **Step 2: Sweep grep for stragglers**

```bash
grep -rni "vòng" app/ components/
```

Inspect each remaining hit. Any that refers to a matchday (the "round" concept) → change to `tuần` / `TUẦN`. Any unrelated Vietnamese phrase (e.g. literal "cycle"/"loop") → leave alone. Expected: no remaining matchday-related hits.

- [ ] **Step 3: Typecheck**

```bash
npx tsc --noEmit
```

- [ ] **Step 4: Commit**

```bash
git add app/ components/
git -c commit.gpgsign=false commit -m "chore(ui): rename VÒNG to TUẦN to match week terminology"
```

---

## Task 19: Full regression + manual smoke

- [ ] **Step 1: Run full test suite + typecheck + lint**

```bash
npm test
npx tsc --noEmit
npm run lint
```

Expected: all pass.

- [ ] **Step 2: Backup DB**

```bash
cp data/huc.db data/huc.db.bak-pre-season-config
```

- [ ] **Step 3: Boot dev + manual smoke (Scenario A — existing DB)**

```bash
npm run dev
```

Visit `http://localhost:3000` and confirm:
1. Public homepage still loads and shows `TUẦN X/Y`.
2. Log in at `/admin/login`, visit `/admin/mua-giai` — existing Mùa 1 still listed as `ĐANG`, sidebar still works.
3. Visit detail — locked summary appears with `TUẦN`, `TRẬN / TUẦN`, `NGÀY DỰ KIẾN` rows. No edit affordance.

- [ ] **Step 4: Manual smoke (Scenario B — fresh DB)**

Stop dev, then:

```bash
rm data/huc.db
npm run dev
```

Visit `/admin/mua-giai`:
1. Click "Chuẩn bị Mùa N" → routed to draft detail with form populated by defaults (5, 2, blank date).
2. Change values → click "Lưu" → "Đã lưu" toast appears, refresh keeps values.
3. Click "Bắt đầu mùa" → confirm → page reloads as locked active view.
4. Try to create another draft — blocked at API level (the sidebar still shows the prep card but POST returns 409). Confirm by manual `curl` if needed.
5. Visit `/admin/lich-tran/them` → create a week — should insert `games_per_week` (configured value) matches.

- [ ] **Step 5: Manual smoke (Scenario C — draft delete)**

1. Fresh DB → create draft.
2. Click "Xoá bản nháp" → confirm → returned to `/admin/mua-giai` with no draft.

- [ ] **Step 6: Restore DB (if needed)**

```bash
cp data/huc.db.bak-pre-season-config data/huc.db
```

- [ ] **Step 7: Final commit (if any uncommitted polish)**

```bash
git status
# If clean, no commit needed.
```

---

## Done criteria

- All vitest tests pass.
- `npx tsc --noEmit` clean.
- `npm run lint` clean.
- Manual scenarios A/B/C above all behave as described.
- `data/huc.db` migrates on first boot without data loss.

## Out of scope (do not implement)

- Archive UI on the season detail page (no admin button to archive a season — archive route exists but has no caller yet; future work).
- Editing config after activation. Locked permanently.
- Auto-scheduling weeks. Admin still creates each week manually.
- Multiple drafts. One at a time per spec.
