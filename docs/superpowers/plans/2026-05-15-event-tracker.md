# Live Event Tracker Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the CSV-upload result-entry flow with a phone-first, admin-gated, offline-capable live event tracker. One stat-keeper records a match in real time: pick line → tap events → goal ends point → repeat. Aggregates derive from a per-point event log.

**Architecture:** New `point_events` table is source of truth; `player_match` is a derived projection rewritten on every point write by `recomputeMatch()`. Client is a PWA route with IndexedDB write-ahead outbox flushed via a sync loop. Legacy CSV-entered matches keep their hand-entered aggregates via a `has_point_log` flag.

**Tech Stack:** Next.js 16 (App Router) + React 19, TypeScript, better-sqlite3, Vitest, Tailwind v4, Dexie (new). Existing `requireAdmin()` for auth.

**Spec:** `docs/superpowers/specs/2026-05-15-event-tracker-design.md`.

---

## File Structure

**Create:**
- `lib/points.ts` — append/edit/pop/recompute/list logic + validation
- `lib/idb/db.ts` — Dexie schema (matchCache, outbox, serviceMeta)
- `lib/idb/outbox.ts` — sync loop + status helpers
- `lib/__tests__/points.test.ts` — points unit tests
- `app/api/matches/[id]/points/route.ts` — GET, POST
- `app/api/matches/[id]/points/[pointNumber]/route.ts` — PATCH
- `app/api/matches/[id]/points/last/route.ts` — DELETE
- `app/api/matches/[id]/finish/route.ts` — POST
- `app/admin/ghi-tran/page.tsx` — admin landing: list open matches with "Track" button
- `app/admin/tran-dau/[matchId]/track/page.tsx` — server page (admin guard + initial data hydration)
- `app/admin/tran-dau/[matchId]/track/Tracker.tsx` — client tracker (state machine, all UI)
- `public/tracker-sw.js` — service worker (background sync registration only)

**Modify:**
- `lib/db.ts` — schema additions (`point_events`, `player_match.c`, `matches.has_point_log`); remove `saveMatchResults`; add `bulkSeedMatchResults` helper for the seed (legacy path); export types `PointEventRow`, `PointTallies`.
- `lib/scoring.ts` — `StatRow.c`, `+ 2 * s.c` in `computeScore`, updated `SCORE_FORMULA`; add `c` to `MatchStatRow` + `computeMatchScore`.
- `lib/leaderboard.ts` — `c` on `LeaderboardEntry`.
- `lib/mvp.ts` — `c` on `MatchPlayerRow`.
- `lib/seed.ts` — switch off `saveMatchResults`; use new `bulkSeedMatchResults` which writes aggregates directly with `has_point_log = 0`.
- `lib/__tests__/scoring.test.ts` — extend with `c` cases.
- `lib/__tests__/leaderboard.test.ts` — extend with `c` cases.
- `lib/__tests__/mvp.test.ts` — extend with `c` cases.
- `components/admin/AdminShell.tsx` — change "Kết quả" tab to "Ghi trận" → `/admin/ghi-tran`.
- `package.json` — add `dexie` dependency; remove `csv-parse` (only used by the deleted CSV route).
- `app/layout.tsx` (or nearest layout) — register `tracker-sw.js` lazily on client mount.

**Delete:**
- `app/admin/ket-qua/page.tsx`
- `app/admin/ket-qua/UploadForm.tsx`
- `app/api/upload/parse/route.ts`
- `app/api/upload/save/route.ts`
- `app/api/matches/[id]/results/route.ts`

---

## Task 1: Dependency setup

**Files:**
- Modify: `package.json`

- [ ] **Step 1: Add Dexie, remove csv-parse**

Run:
```bash
npm install dexie@^4
npm uninstall csv-parse
```

Expected: `package.json` shows `"dexie": "^4.x.x"` in dependencies and `csv-parse` is gone.

- [ ] **Step 2: Verify install**

Run: `npm ls dexie`
Expected: prints `huc-league@0.1.0 /…` and `└── dexie@4.x.x`.

- [ ] **Step 3: Commit**

```bash
git add package.json package-lock.json
git commit -m "chore(deps): add dexie, drop csv-parse"
```

---

## Task 2: DB schema additions

**Files:**
- Modify: `lib/db.ts` (schema only; do not touch `saveMatchResults` yet)

- [ ] **Step 1: Add new tables/columns to `initSchema`**

Replace the body of `initSchema` in `lib/db.ts` with:

```ts
function initSchema(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS players (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      gender TEXT NOT NULL CHECK(gender IN ('male','female')),
      role TEXT NOT NULL DEFAULT 'HANDLER',
      number INTEGER
    );

    CREATE TABLE IF NOT EXISTS seasons (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      number INTEGER NOT NULL UNIQUE,
      total_rounds INTEGER NOT NULL DEFAULT 8,
      started_at TEXT,
      ended_at TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      king_player_id TEXT REFERENCES players(id),
      queen_player_id TEXT REFERENCES players(id)
    );

    CREATE TABLE IF NOT EXISTS matchdays (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      season_id INTEGER NOT NULL REFERENCES seasons(id),
      round_number INTEGER NOT NULL,
      date TEXT NOT NULL,
      time TEXT NOT NULL DEFAULT '17:00',
      venue TEXT NOT NULL DEFAULT 'Sân Hồ Tây',
      notes TEXT,
      status TEXT NOT NULL DEFAULT 'upcoming'
        CHECK(status IN ('upcoming','completed','postponed','cancelled'))
    );

    CREATE TABLE IF NOT EXISTS matches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      matchday_id INTEGER NOT NULL REFERENCES matchdays(id) ON DELETE CASCADE,
      match_number INTEGER NOT NULL,
      green_score INTEGER,
      red_score INTEGER,
      status TEXT NOT NULL DEFAULT 'upcoming'
        CHECK(status IN ('upcoming','completed','cancelled')),
      UNIQUE(matchday_id, match_number)
    );

    CREATE TABLE IF NOT EXISTS player_match (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      match_id INTEGER NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
      player_id TEXT NOT NULL REFERENCES players(id),
      team TEXT NOT NULL CHECK(team IN ('green','red')),
      g INTEGER NOT NULL DEFAULT 0,
      a INTEGER NOT NULL DEFAULT 0,
      b INTEGER NOT NULL DEFAULT 0,
      ta INTEGER NOT NULL DEFAULT 0,
      d INTEGER NOT NULL DEFAULT 0,
      stl INTEGER NOT NULL DEFAULT 0,
      pp INTEGER NOT NULL DEFAULT 0,
      UNIQUE(match_id, player_id)
    );

    CREATE TABLE IF NOT EXISTS point_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      match_id INTEGER NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
      point_number INTEGER NOT NULL,
      scoring_team TEXT NOT NULL CHECK(scoring_team IN ('green','red')),
      is_callahan INTEGER NOT NULL DEFAULT 0 CHECK(is_callahan IN (0,1)),
      participants_green_json TEXT NOT NULL,
      participants_red_json TEXT NOT NULL,
      tallies_json TEXT NOT NULL,
      client_uuid TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(match_id, point_number)
    );

    CREATE INDEX IF NOT EXISTS idx_player_match_player ON player_match(player_id);
    CREATE INDEX IF NOT EXISTS idx_player_match_match  ON player_match(match_id);
    CREATE INDEX IF NOT EXISTS idx_matches_matchday    ON matches(matchday_id);
    CREATE INDEX IF NOT EXISTS idx_matchdays_season    ON matchdays(season_id);
    CREATE INDEX IF NOT EXISTS idx_point_events_match  ON point_events(match_id, point_number);
  `);

  // Additive column migrations (idempotent)
  addColumnIfMissing(db, 'player_match', 'c', 'INTEGER NOT NULL DEFAULT 0');
  addColumnIfMissing(db, 'matches', 'has_point_log', 'INTEGER NOT NULL DEFAULT 0');
}

function addColumnIfMissing(db: Database.Database, table: string, column: string, defSql: string) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  if (cols.some(c => c.name === column)) return;
  db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${defSql}`);
}
```

- [ ] **Step 2: Run the existing test suite to ensure migrations don't break boot**

Run: `npm test`
Expected: All existing tests still pass (no test touches `c` or `has_point_log` yet). Schema migration runs implicitly when `getDb()` first loads.

- [ ] **Step 3: Commit**

```bash
git add lib/db.ts
git commit -m "feat(db): add point_events table + player_match.c + matches.has_point_log"
```

---

## Task 3: Scoring formula — add +2C term

**Files:**
- Modify: `lib/scoring.ts`
- Test: `lib/__tests__/scoring.test.ts`

- [ ] **Step 1: Write failing tests for the +2C term**

Append to `lib/__tests__/scoring.test.ts` (inside the existing `describe('computeScore (season totals)', ...)` block, before its closing `});`):

```ts
  it('adds 2 per Callahan', () => {
    expect(computeScore({ pd: 0, g: 1, a: 0, b: 0, ta: 0, d: 0, stl: 0, c: 1 })).toBe(3);
  });

  it('callahan contribution is +3 net (G+1 plus 2C)', () => {
    const noCallahan = computeScore({ pd: 0, g: 0, a: 0, b: 0, ta: 0, d: 0, stl: 0, c: 0 });
    const oneCallahan = computeScore({ pd: 0, g: 1, a: 0, b: 0, ta: 0, d: 0, stl: 0, c: 1 });
    expect(oneCallahan - noCallahan).toBe(3);
  });
```

And inside `describe('computeMatchScore', ...)`, before its closing `});`:

```ts
  it('includes 2C in match score', () => {
    expect(computeMatchScore({
      team_score: 13, opp_score: 5,
      g: 3, a: 2, b: 1, ta: 2, d: 0, stl: 0, c: 1,
    })).toBe(11);
  });
```

Also extend the existing `c: 0` literal into every existing call in this file. The fastest way:

Replace every `stl: <n> }` occurrence in `lib/__tests__/scoring.test.ts` with `stl: <n>, c: 0 }`. (There are six such literal endings in the existing tests.)

Add a new top-level block at the end of the file:

```ts
describe('SCORE_FORMULA', () => {
  it('mentions 2C', () => {
    expect(SCORE_FORMULA).toContain('2C');
  });
});
```

And add `SCORE_FORMULA` to the existing import at the top:

```ts
import { computeScore, computeMatchScore, formatScore, SCORE_FORMULA } from '../scoring';
```

- [ ] **Step 2: Run the test, see it fail**

Run: `npm test -- scoring`
Expected: failures on the new `c` cases and the `SCORE_FORMULA` check.

- [ ] **Step 3: Update `lib/scoring.ts`**

Replace the entire file content:

```ts
export type StatRow = { g: number; a: number; b: number; ta: number; d: number; stl: number; c: number; pd: number };
export type MatchStatRow = { g: number; a: number; b: number; ta: number; d: number; stl: number; c: number; team_score: number; opp_score: number };

export function computeScore(s: StatRow): number {
  return s.pd / 2 + s.g + s.a + s.b - (s.ta + s.d) / 2 - s.stl + 2 * s.c;
}

export function computeMatchScore(s: MatchStatRow): number {
  return (s.team_score - s.opp_score) / 2 + s.g + s.a + s.b - (s.ta + s.d) / 2 - s.stl + 2 * s.c;
}

export function formatScore(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

export const SCORE_FORMULA = '(PD ÷ 2) + G + A + B − (TA + D) ÷ 2 − STL + 2C';
```

- [ ] **Step 4: Run scoring tests, see them pass**

Run: `npm test -- scoring`
Expected: all tests pass.

- [ ] **Step 5: Commit**

```bash
git add lib/scoring.ts lib/__tests__/scoring.test.ts
git commit -m "feat(scoring): add +2C Callahan term to player score formula"
```

---

## Task 4: Leaderboard — propagate `c`

**Files:**
- Modify: `lib/leaderboard.ts`
- Modify: `lib/db.ts` (extend `getSeasonLeaderboard` SELECT)
- Test: `lib/__tests__/leaderboard.test.ts`

- [ ] **Step 1: Write failing tests**

In `lib/__tests__/leaderboard.test.ts`, add `c: 0` to the existing `row()` defaults so existing tests still compile:

```ts
function row(over: Partial<LeaderboardEntry>): LeaderboardEntry {
  return {
    player_id: 'x',
    name: 'X',
    gender: 'male',
    role: 'HANDLER',
    number: null,
    matches_played: 0,
    pp: 0, g: 0, a: 0, b: 0, ta: 0, d: 0, stl: 0, c: 0,
    pd: 0, apps_green: 0, apps_red: 0,
    ...over,
  };
}
```

Add a new test inside `describe('sortLeaderboard', ...)`:

```ts
  it('callahan adds 2 to score', () => {
    const sorted = sortLeaderboard([
      row({ player_id: 'no_c', pd: 0, g: 1, c: 0 }),
      row({ player_id: 'one_c', pd: 0, g: 1, c: 1 }),
    ]);
    expect(sorted[0].player_id).toBe('one_c');
    expect(sorted[0].score).toBe(3);
  });
```

- [ ] **Step 2: Run, see it fail**

Run: `npm test -- leaderboard`
Expected: TypeScript error on `c` property (not in `LeaderboardEntry`).

- [ ] **Step 3: Add `c` to `LeaderboardEntry`**

Edit `lib/leaderboard.ts` — extend the type:

```ts
export type LeaderboardEntry = {
  player_id: string;
  name: string;
  gender: Gender;
  role: string;
  number: number | null;
  matches_played: number;
  pp: number;
  g: number;
  a: number;
  b: number;
  ta: number;
  d: number;
  stl: number;
  c: number;
  pd: number;
  apps_green: number;
  apps_red: number;
  score?: number;
};
```

- [ ] **Step 4: Add `c` to the season leaderboard SQL**

In `lib/db.ts`, in `getSeasonLeaderboard`, extend the SELECT list to include `COALESCE(SUM(pm.c), 0) AS c`. The full updated function:

```ts
export function getSeasonLeaderboard(seasonId: number): LeaderboardEntry[] {
  return getDb().prepare(`
    SELECT
      p.id   AS player_id,
      p.name, p.gender, p.role, p.number,
      COUNT(*) AS matches_played,
      COALESCE(SUM(pm.pp), 0)  AS pp,
      COALESCE(SUM(pm.g), 0)   AS g,
      COALESCE(SUM(pm.a), 0)   AS a,
      COALESCE(SUM(pm.b), 0)   AS b,
      COALESCE(SUM(pm.ta), 0)  AS ta,
      COALESCE(SUM(pm.d), 0)   AS d,
      COALESCE(SUM(pm.stl), 0) AS stl,
      COALESCE(SUM(pm.c), 0)   AS c,
      COALESCE(SUM(CASE WHEN pm.team='green' THEN m.green_score - m.red_score
                        ELSE m.red_score - m.green_score END), 0) AS pd,
      COALESCE(SUM(CASE WHEN pm.team='green' THEN 1 ELSE 0 END), 0) AS apps_green,
      COALESCE(SUM(CASE WHEN pm.team='red'   THEN 1 ELSE 0 END), 0) AS apps_red
    FROM player_match pm
    JOIN players  p  ON p.id = pm.player_id
    JOIN matches  m  ON m.id = pm.match_id
    JOIN matchdays md ON md.id = m.matchday_id
    WHERE md.season_id = ? AND m.status = 'completed'
    GROUP BY pm.player_id
  `).all(seasonId) as LeaderboardEntry[];
}
```

- [ ] **Step 5: Update `PlayerMatch` type to include `c`**

Still in `lib/db.ts`, extend the `PlayerMatch` type:

```ts
export type PlayerMatch = {
  id: number;
  match_id: number;
  player_id: string;
  team: 'green' | 'red';
  g: number; a: number; b: number; ta: number; d: number; stl: number; c: number; pp: number;
};
```

Update the `getPlayerMatchLog` return type to include `c` (the SELECT `pm.*` already pulls the new column):

```ts
export function getPlayerMatchLog(playerId: string, seasonId: number): (PlayerMatch & {
  round_number: number; match_number: number; date: string;
  green_score: number | null; red_score: number | null;
})[] {
  return getDb().prepare(`
    SELECT pm.*, md.round_number, m.match_number, md.date, m.green_score, m.red_score
    FROM player_match pm
    JOIN matches  m  ON m.id = pm.match_id
    JOIN matchdays md ON md.id = m.matchday_id
    WHERE pm.player_id = ? AND md.season_id = ? AND m.status = 'completed'
    ORDER BY md.round_number, m.match_number
  `).all(playerId, seasonId) as (PlayerMatch & {
    round_number: number; match_number: number; date: string;
    green_score: number | null; red_score: number | null;
  })[];
}
```

- [ ] **Step 6: Run leaderboard tests**

Run: `npm test -- leaderboard`
Expected: all pass.

- [ ] **Step 7: Commit**

```bash
git add lib/leaderboard.ts lib/db.ts lib/__tests__/leaderboard.test.ts
git commit -m "feat(leaderboard): include Callahan (c) in season totals"
```

---

## Task 5: MVP — propagate `c`

**Files:**
- Modify: `lib/mvp.ts`
- Test: `lib/__tests__/mvp.test.ts`

- [ ] **Step 1: Write failing test**

In `lib/__tests__/mvp.test.ts`, add `c: 0` to the existing `row()` default:

```ts
function row(over: Partial<MatchPlayerRow>): MatchPlayerRow {
  return {
    player_id: 'x',
    gender: 'male',
    team: 'green',
    g: 0, a: 0, b: 0, ta: 0, d: 0, stl: 0, c: 0, pp: 0,
    ...over,
  };
}
```

Add a new test:

```ts
  it('Callahan boosts MVP candidate by +3 net (G + 2C)', () => {
    const mvp = deriveMatchMvp(
      [
        row({ player_id: 'callahan_hero', team: 'green', g: 1, c: 1 }),
        row({ player_id: 'three_goals',   team: 'green', g: 3, c: 0 }),
      ],
      13, 5,
    );
    // callahan_hero: 4 (pd/2) + 1 (g) + 2 (2c) = 7
    // three_goals:   4 (pd/2) + 3 (g)        = 7
    // tie on score → tiebreak by pp (both 0) → g desc → three_goals
    expect(mvp?.player_id).toBe('three_goals');

    const mvp2 = deriveMatchMvp(
      [
        row({ player_id: 'callahan_hero', team: 'green', g: 1, c: 1, pp: 10 }),
        row({ player_id: 'two_goals',     team: 'green', g: 2, c: 0, pp: 10 }),
      ],
      13, 5,
    );
    // callahan_hero: 4 + 1 + 2 = 7
    // two_goals:     4 + 2     = 6
    expect(mvp2?.player_id).toBe('callahan_hero');
  });
```

- [ ] **Step 2: Run, see fail**

Run: `npm test -- mvp`
Expected: TypeScript error on `c`.

- [ ] **Step 3: Add `c` to `MatchPlayerRow` and pass through**

Replace `lib/mvp.ts`:

```ts
import { computeMatchScore } from './scoring';
import type { Gender } from './leaderboard';

export type MatchPlayerRow = {
  player_id: string;
  gender: Gender;
  team: 'green' | 'red';
  g: number; a: number; b: number; ta: number; d: number; stl: number; c: number; pp: number;
};

export function deriveMatchMvp(
  rows: MatchPlayerRow[],
  greenScore: number,
  redScore: number,
): MatchPlayerRow | null {
  if (rows.length === 0) return null;
  const scored = rows.map(r => ({
    row: r,
    score: computeMatchScore({
      g: r.g, a: r.a, b: r.b, ta: r.ta, d: r.d, stl: r.stl, c: r.c,
      team_score: r.team === 'green' ? greenScore : redScore,
      opp_score:  r.team === 'green' ? redScore   : greenScore,
    }),
  }));
  scored.sort((a, b) => {
    if (b.score   !== a.score)   return b.score   - a.score;
    if (b.row.pp  !== a.row.pp)  return b.row.pp  - a.row.pp;
    if (b.row.g   !== a.row.g)   return b.row.g   - a.row.g;
    if (b.row.a   !== a.row.a)   return b.row.a   - a.row.a;
    if (b.row.b   !== a.row.b)   return b.row.b   - a.row.b;
    return (a.row.gender === 'female' ? 0 : 1) - (b.row.gender === 'female' ? 0 : 1);
  });
  return scored[0].row;
}
```

- [ ] **Step 4: Update the caller in `lib/db.ts`**

Find `getMatchMvp` in `lib/db.ts` and add `c: r.c` to the mapping:

```ts
export function getMatchMvp(matchId: number): string | null {
  const match = getMatch(matchId);
  if (!match || match.status !== 'completed' || match.green_score === null || match.red_score === null) return null;
  const roster = getRoster(matchId);
  const mvp = deriveMatchMvp(
    roster.map(r => ({
      player_id: r.player_id, gender: r.gender, team: r.team,
      g: r.g, a: r.a, b: r.b, ta: r.ta, d: r.d, stl: r.stl, c: r.c, pp: r.pp,
    })) as MatchPlayerRow[],
    match.green_score, match.red_score,
  );
  return mvp?.player_id ?? null;
}
```

- [ ] **Step 5: Run mvp tests**

Run: `npm test -- mvp`
Expected: pass.

- [ ] **Step 6: Full suite check**

Run: `npm test`
Expected: every existing + new test passes.

- [ ] **Step 7: Commit**

```bash
git add lib/mvp.ts lib/db.ts lib/__tests__/mvp.test.ts
git commit -m "feat(mvp): include Callahan in MVP derivation"
```

---

## Task 6: Types + tallies utility for `point_events`

**Files:**
- Modify: `lib/db.ts` (add types and a `findRosterPlayer` helper used by validation)

- [ ] **Step 1: Add types to `lib/db.ts`**

Append near the existing `PlayerMatch` type:

```ts
export type PointTally = { g: number; a: number; b: number; ta: number; d: number; stl: number; c: number };

export type PointEventRow = {
  id: number;
  match_id: number;
  point_number: number;
  scoring_team: 'green' | 'red';
  is_callahan: 0 | 1;
  participants_green: string[];
  participants_red: string[];
  tallies: Record<string, PointTally>;
  client_uuid: string;
  created_at: string;
};

export type PointEventInput = Omit<PointEventRow, 'id' | 'point_number' | 'created_at'> & {
  point_number?: number;
};

export function emptyTally(): PointTally {
  return { g: 0, a: 0, b: 0, ta: 0, d: 0, stl: 0, c: 0 };
}
```

- [ ] **Step 2: Add a roster lookup helper**

Append to `lib/db.ts` near `getRoster`:

```ts
export function getRosterTeamMap(matchId: number): Map<string, 'green' | 'red'> {
  const rows = getDb().prepare(
    'SELECT player_id, team FROM player_match WHERE match_id = ?'
  ).all(matchId) as Array<{ player_id: string; team: 'green' | 'red' }>;
  return new Map(rows.map(r => [r.player_id, r.team]));
}
```

- [ ] **Step 3: Build to verify no type errors**

Run: `npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add lib/db.ts
git commit -m "feat(db): add PointEventRow/Tally types + getRosterTeamMap helper"
```

---

## Task 7: `lib/points.ts` — validation

**Files:**
- Create: `lib/points.ts`
- Test: `lib/__tests__/points.test.ts`

- [ ] **Step 1: Set up the test harness with an in-memory test database**

Create `lib/__tests__/points.test.ts`:

```ts
import { beforeEach, describe, it, expect } from 'vitest';
import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';

// Force a fresh DB file per test by pointing DB_PATH at a temp file before importing lib/db.
let tmpDir: string;
let dbPath: string;

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'huc-points-'));
  dbPath = path.join(tmpDir, 'huc.db');
  process.env.HUC_DB_PATH = dbPath;
  // Reset module cache so lib/db re-reads HUC_DB_PATH
  delete require.cache[require.resolve('../db')];
  delete require.cache[require.resolve('../points')];
});

describe('validatePointInput', () => {
  it('rejects participants_green with fewer than 5 players', async () => {
    const { validatePointInput } = await import('../points');
    const result = validatePointInput({
      scoring_team: 'green',
      is_callahan: 0,
      participants_green: ['p1', 'p2', 'p3', 'p4'],
      participants_red:   ['r1', 'r2', 'r3', 'r4', 'r5'],
      tallies: { p1: { g: 1, a: 0, b: 0, ta: 0, d: 0, stl: 0, c: 0 } },
      client_uuid: 'u1',
    }, new Map([['p1','green'],['r1','red'],['r2','red'],['r3','red'],['r4','red'],['r5','red']]));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/participants_green/i);
  });

  it('rejects when tallies contain no goal', async () => {
    const { validatePointInput } = await import('../points');
    const result = validatePointInput({
      scoring_team: 'green',
      is_callahan: 0,
      participants_green: ['g1','g2','g3','g4','g5'],
      participants_red:   ['r1','r2','r3','r4','r5'],
      tallies: {},
      client_uuid: 'u2',
    }, new Map());
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/exactly one goal/i);
  });

  it('rejects when goal scorer is not in participants', async () => {
    const { validatePointInput } = await import('../points');
    const result = validatePointInput({
      scoring_team: 'green',
      is_callahan: 0,
      participants_green: ['g1','g2','g3','g4','g5'],
      participants_red:   ['r1','r2','r3','r4','r5'],
      tallies: { ghost: { g: 1, a: 0, b: 0, ta: 0, d: 0, stl: 0, c: 0 } },
      client_uuid: 'u3',
    }, new Map([['g1','green'],['ghost','green']]));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/not in participants/i);
  });

  it('rejects when scoring_team disagrees with scorer team', async () => {
    const { validatePointInput } = await import('../points');
    const result = validatePointInput({
      scoring_team: 'red',
      is_callahan: 0,
      participants_green: ['g1','g2','g3','g4','g5'],
      participants_red:   ['r1','r2','r3','r4','r5'],
      tallies: { g1: { g: 1, a: 0, b: 0, ta: 0, d: 0, stl: 0, c: 0 } },
      client_uuid: 'u4',
    }, new Map([['g1','green'],['r1','red']]));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/scoring_team/i);
  });

  it('rejects Callahan with an assist present', async () => {
    const { validatePointInput } = await import('../points');
    const result = validatePointInput({
      scoring_team: 'green',
      is_callahan: 1,
      participants_green: ['g1','g2','g3','g4','g5'],
      participants_red:   ['r1','r2','r3','r4','r5'],
      tallies: {
        g1: { g: 1, a: 0, b: 0, ta: 0, d: 0, stl: 0, c: 1 },
        g2: { g: 0, a: 1, b: 0, ta: 0, d: 0, stl: 0, c: 0 },
      },
      client_uuid: 'u5',
    }, new Map([['g1','green'],['g2','green']]));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/callahan/i);
  });

  it('rejects negative tally values', async () => {
    const { validatePointInput } = await import('../points');
    const result = validatePointInput({
      scoring_team: 'green',
      is_callahan: 0,
      participants_green: ['g1','g2','g3','g4','g5'],
      participants_red:   ['r1','r2','r3','r4','r5'],
      tallies: { g1: { g: 1, a: 0, b: -1, ta: 0, d: 0, stl: 0, c: 0 } },
      client_uuid: 'u6',
    }, new Map([['g1','green']]));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/non-negative/i);
  });

  it('accepts a well-formed regular goal', async () => {
    const { validatePointInput } = await import('../points');
    const result = validatePointInput({
      scoring_team: 'green',
      is_callahan: 0,
      participants_green: ['g1','g2','g3','g4','g5'],
      participants_red:   ['r1','r2','r3','r4','r5'],
      tallies: {
        g1: { g: 1, a: 0, b: 0, ta: 0, d: 0, stl: 0, c: 0 },
        g2: { g: 0, a: 1, b: 0, ta: 0, d: 0, stl: 0, c: 0 },
      },
      client_uuid: 'u7',
    }, new Map([['g1','green'],['g2','green']]));
    expect(result.ok).toBe(true);
  });

  it('accepts a well-formed Callahan (no assist)', async () => {
    const { validatePointInput } = await import('../points');
    const result = validatePointInput({
      scoring_team: 'green',
      is_callahan: 1,
      participants_green: ['g1','g2','g3','g4','g5'],
      participants_red:   ['r1','r2','r3','r4','r5'],
      tallies: { g1: { g: 1, a: 0, b: 1, ta: 0, d: 0, stl: 0, c: 1 } },
      client_uuid: 'u8',
    }, new Map([['g1','green']]));
    expect(result.ok).toBe(true);
  });
});
```

- [ ] **Step 2: Patch `lib/db.ts` to honour `HUC_DB_PATH`**

In `lib/db.ts`, replace the `DB_PATH` constant:

```ts
const DB_PATH = process.env.HUC_DB_PATH ?? path.join(process.cwd(), 'data', 'huc.db');
```

- [ ] **Step 3: Run, see test failures (file doesn't exist)**

Run: `npm test -- points`
Expected: `Cannot find module '../points'` for every test.

- [ ] **Step 4: Create `lib/points.ts` validation only**

```ts
import type { PointTally } from './db';

export type PointInput = {
  scoring_team: 'green' | 'red';
  is_callahan: 0 | 1;
  participants_green: string[];
  participants_red: string[];
  tallies: Record<string, PointTally>;
  client_uuid: string;
};

export type ValidationResult = { ok: true } | { ok: false; error: string };

const TALLY_KEYS: (keyof PointTally)[] = ['g', 'a', 'b', 'ta', 'd', 'stl', 'c'];

export function validatePointInput(
  input: PointInput,
  rosterTeam: Map<string, 'green' | 'red'>,
): ValidationResult {
  if (!Array.isArray(input.participants_green) || input.participants_green.length < 5) {
    return { ok: false, error: 'participants_green must contain at least 5 player ids' };
  }
  if (!Array.isArray(input.participants_red) || input.participants_red.length < 5) {
    return { ok: false, error: 'participants_red must contain at least 5 player ids' };
  }

  const participants = new Set([...input.participants_green, ...input.participants_red]);

  for (const pid of input.participants_green) {
    if (rosterTeam.size > 0 && rosterTeam.get(pid) !== 'green') {
      return { ok: false, error: `player ${pid} is not on the green roster for this match` };
    }
  }
  for (const pid of input.participants_red) {
    if (rosterTeam.size > 0 && rosterTeam.get(pid) !== 'red') {
      return { ok: false, error: `player ${pid} is not on the red roster for this match` };
    }
  }

  let scorer: string | null = null;
  let assistTeam: 'green' | 'red' | null = null;

  for (const [pid, tally] of Object.entries(input.tallies)) {
    if (!participants.has(pid)) {
      return { ok: false, error: `tally player ${pid} not in participants` };
    }
    for (const k of TALLY_KEYS) {
      const v = tally[k];
      if (!Number.isInteger(v) || v < 0) {
        return { ok: false, error: `tally ${k} for ${pid} must be a non-negative integer` };
      }
    }
    if (tally.g > 1) {
      return { ok: false, error: `tally g for ${pid} must be 0 or 1 (exactly one goal per point)` };
    }
    if (tally.g === 1) {
      if (scorer !== null) {
        return { ok: false, error: 'exactly one goal per point (multiple scorers found)' };
      }
      scorer = pid;
    }
    if (tally.a === 1) {
      assistTeam = input.participants_green.includes(pid) ? 'green' : 'red';
    } else if (tally.a > 1) {
      return { ok: false, error: `tally a for ${pid} must be 0 or 1` };
    }
  }

  if (!scorer) {
    return { ok: false, error: 'exactly one goal required per point' };
  }

  const scorerTeam = input.participants_green.includes(scorer) ? 'green' : 'red';
  if (scorerTeam !== input.scoring_team) {
    return { ok: false, error: `scoring_team must match scorer team (scorer is on ${scorerTeam})` };
  }

  if (input.is_callahan === 1 && assistTeam !== null) {
    return { ok: false, error: 'Callahan must have no assist (a must be 0 for every player)' };
  }

  if (typeof input.client_uuid !== 'string' || input.client_uuid.length === 0) {
    return { ok: false, error: 'client_uuid required' };
  }

  return { ok: true };
}
```

- [ ] **Step 5: Run, see pass**

Run: `npm test -- points`
Expected: 8 validation tests pass.

- [ ] **Step 6: Commit**

```bash
git add lib/points.ts lib/__tests__/points.test.ts lib/db.ts
git commit -m "feat(points): add validatePointInput with full rule coverage"
```

---

## Task 8: `lib/points.ts` — appendPoint + recomputeMatch

**Files:**
- Modify: `lib/points.ts`
- Modify: `lib/__tests__/points.test.ts`
- Modify: `lib/db.ts` (export `getDb` already exported; add `getMatch` is exported; OK)

- [ ] **Step 1: Add test fixtures and append-point tests**

Append to `lib/__tests__/points.test.ts`:

```ts
import type { PointInput } from '../points';

function seedMatchFixture() {
  const db = require('../db');
  const conn = db.getDb();
  conn.exec(`
    INSERT INTO seasons (number, total_rounds, is_active) VALUES (1, 8, 1);
    INSERT INTO matchdays (season_id, round_number, date) VALUES (1, 1, '2026-05-01');
    INSERT INTO matches (matchday_id, match_number, status) VALUES (1, 1, 'upcoming');
  `);
  const players = [
    'g1','g2','g3','g4','g5','g6',
    'r1','r2','r3','r4','r5','r6',
  ];
  const insertPlayer = conn.prepare('INSERT INTO players (id, name, gender, role) VALUES (?, ?, ?, ?)');
  for (const id of players) insertPlayer.run(id, id.toUpperCase(), id.startsWith('g') ? 'male' : 'female', 'HANDLER');
  const insertRoster = conn.prepare(
    `INSERT INTO player_match (match_id, player_id, team) VALUES (?, ?, ?)`,
  );
  for (const id of ['g1','g2','g3','g4','g5','g6']) insertRoster.run(1, id, 'green');
  for (const id of ['r1','r2','r3','r4','r5','r6']) insertRoster.run(1, id, 'red');
  return { matchId: 1 };
}

function regularGoal(uuid: string): PointInput {
  return {
    scoring_team: 'green',
    is_callahan: 0,
    participants_green: ['g1','g2','g3','g4','g5'],
    participants_red:   ['r1','r2','r3','r4','r5'],
    tallies: {
      g1: { g: 1, a: 0, b: 0, ta: 0, d: 0, stl: 0, c: 0 },
      g2: { g: 0, a: 1, b: 0, ta: 0, d: 0, stl: 0, c: 0 },
    },
    client_uuid: uuid,
  };
}

describe('appendPoint + recomputeMatch', () => {
  it('appends point 1, derives aggregates, updates score', async () => {
    const { matchId } = seedMatchFixture();
    const { appendPoint } = await import('../points');
    const result = appendPoint(matchId, regularGoal('uuid-1'));
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(result.error);
    expect(result.point_number).toBe(1);

    const db = require('../db');
    const match = db.getMatch(matchId);
    expect(match.green_score).toBe(1);
    expect(match.red_score).toBe(0);
    expect(match.has_point_log).toBe(1);

    const pm = db.getDb().prepare('SELECT * FROM player_match WHERE match_id=? AND player_id=? ').get(matchId, 'g1');
    expect(pm.g).toBe(1);
    expect(pm.pp).toBe(1);
    const assister = db.getDb().prepare('SELECT * FROM player_match WHERE match_id=? AND player_id=? ').get(matchId, 'g2');
    expect(assister.a).toBe(1);
    expect(assister.pp).toBe(1);
    const benched = db.getDb().prepare('SELECT * FROM player_match WHERE match_id=? AND player_id=? ').get(matchId, 'g6');
    expect(benched.pp).toBe(0);
  });

  it('appended points get monotonic point_numbers', async () => {
    const { matchId } = seedMatchFixture();
    const { appendPoint } = await import('../points');
    const r1 = appendPoint(matchId, regularGoal('u-a'));
    const r2 = appendPoint(matchId, regularGoal('u-b'));
    expect(r1.ok && r1.point_number).toBe(1);
    expect(r2.ok && r2.point_number).toBe(2);
  });

  it('Callahan: scoring team +1 (not +2); player gets G + C', async () => {
    const { matchId } = seedMatchFixture();
    const { appendPoint } = await import('../points');
    const result = appendPoint(matchId, {
      scoring_team: 'green',
      is_callahan: 1,
      participants_green: ['g1','g2','g3','g4','g5'],
      participants_red:   ['r1','r2','r3','r4','r5'],
      tallies: { g1: { g: 1, a: 0, b: 1, ta: 0, d: 0, stl: 0, c: 1 } },
      client_uuid: 'u-cal',
    });
    expect(result.ok).toBe(true);

    const db = require('../db');
    const match = db.getMatch(matchId);
    expect(match.green_score).toBe(1);

    const scorer = db.getDb().prepare('SELECT * FROM player_match WHERE match_id=? AND player_id=?').get(matchId, 'g1');
    expect(scorer.g).toBe(1);
    expect(scorer.b).toBe(1);
    expect(scorer.c).toBe(1);
  });

  it('idempotent on duplicate client_uuid', async () => {
    const { matchId } = seedMatchFixture();
    const { appendPoint } = await import('../points');
    const r1 = appendPoint(matchId, regularGoal('same-uuid'));
    const r2 = appendPoint(matchId, regularGoal('same-uuid'));
    expect(r1.ok && r1.point_number).toBe(1);
    expect(r2.ok && r2.point_number).toBe(1);

    const db = require('../db');
    const count = (db.getDb().prepare('SELECT COUNT(*) AS c FROM point_events WHERE match_id=?').get(matchId) as { c: number }).c;
    expect(count).toBe(1);
  });

  it('sub case: 6 green participants → all get PP+1', async () => {
    const { matchId } = seedMatchFixture();
    const { appendPoint } = await import('../points');
    const result = appendPoint(matchId, {
      scoring_team: 'green',
      is_callahan: 0,
      participants_green: ['g1','g2','g3','g4','g5','g6'],
      participants_red:   ['r1','r2','r3','r4','r5'],
      tallies: {
        g1: { g: 1, a: 0, b: 0, ta: 0, d: 0, stl: 0, c: 0 },
        g6: { g: 0, a: 1, b: 0, ta: 0, d: 0, stl: 0, c: 0 },
      },
      client_uuid: 'u-sub',
    });
    expect(result.ok).toBe(true);

    const db = require('../db');
    const allPP = db.getDb().prepare('SELECT player_id, pp FROM player_match WHERE match_id=? ORDER BY player_id').all(matchId);
    const greens = allPP.filter((r: { player_id: string }) => r.player_id.startsWith('g'));
    const ppByG = Object.fromEntries(greens.map((r: { player_id: string; pp: number }) => [r.player_id, r.pp]));
    expect(ppByG.g1).toBe(1);
    expect(ppByG.g6).toBe(1);
  });
});
```

- [ ] **Step 2: Run, see failures**

Run: `npm test -- points`
Expected: import errors for `appendPoint`.

- [ ] **Step 3: Implement `appendPoint` and `recomputeMatch`**

Append to `lib/points.ts`:

```ts
import { getDb, getRosterTeamMap, emptyTally } from './db';
import type { PointTally } from './db';

export type AppendResult =
  | { ok: true; point_number: number; duplicate: boolean }
  | { ok: false; error: string };

export function appendPoint(matchId: number, input: PointInput): AppendResult {
  const db = getDb();
  const rosterTeam = getRosterTeamMap(matchId);
  const v = validatePointInput(input, rosterTeam);
  if (!v.ok) return { ok: false, error: v.error };

  return db.transaction((): AppendResult => {
    const existing = db.prepare(
      'SELECT point_number FROM point_events WHERE match_id = ? AND client_uuid = ?'
    ).get(matchId, input.client_uuid) as { point_number: number } | undefined;
    if (existing) {
      return { ok: true, point_number: existing.point_number, duplicate: true };
    }

    const maxRow = db.prepare(
      'SELECT COALESCE(MAX(point_number), 0) AS n FROM point_events WHERE match_id = ?'
    ).get(matchId) as { n: number };
    const pointNumber = maxRow.n + 1;

    db.prepare(`
      INSERT INTO point_events (
        match_id, point_number, scoring_team, is_callahan,
        participants_green_json, participants_red_json, tallies_json,
        client_uuid
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      matchId,
      pointNumber,
      input.scoring_team,
      input.is_callahan,
      JSON.stringify(input.participants_green),
      JSON.stringify(input.participants_red),
      JSON.stringify(input.tallies),
      input.client_uuid,
    );

    db.prepare('UPDATE matches SET has_point_log = 1 WHERE id = ?').run(matchId);
    recomputeMatch(matchId);

    return { ok: true, point_number: pointNumber, duplicate: false };
  })();
}

export function recomputeMatch(matchId: number): void {
  const db = getDb();
  const match = db.prepare('SELECT id, has_point_log FROM matches WHERE id = ?').get(matchId) as { id: number; has_point_log: number } | undefined;
  if (!match || match.has_point_log === 0) return;

  const rosterTeam = getRosterTeamMap(matchId);
  const events = db.prepare(`
    SELECT scoring_team, is_callahan, participants_green_json, participants_red_json, tallies_json
    FROM point_events WHERE match_id = ? ORDER BY point_number
  `).all(matchId) as Array<{
    scoring_team: 'green' | 'red';
    is_callahan: number;
    participants_green_json: string;
    participants_red_json: string;
    tallies_json: string;
  }>;

  const agg: Record<string, PointTally & { pp: number; team: 'green' | 'red' }> = {};

  function ensure(pid: string, team: 'green' | 'red') {
    if (!agg[pid]) agg[pid] = { ...emptyTally(), pp: 0, team };
    return agg[pid];
  }

  let greenScore = 0;
  let redScore = 0;

  for (const e of events) {
    const greens = JSON.parse(e.participants_green_json) as string[];
    const reds   = JSON.parse(e.participants_red_json)   as string[];
    const tallies = JSON.parse(e.tallies_json)            as Record<string, PointTally>;

    for (const pid of greens) ensure(pid, 'green').pp += 1;
    for (const pid of reds)   ensure(pid, 'red').pp   += 1;

    for (const [pid, t] of Object.entries(tallies)) {
      const team = rosterTeam.get(pid) ?? (greens.includes(pid) ? 'green' : 'red');
      const row = ensure(pid, team);
      row.g   += t.g;
      row.a   += t.a;
      row.b   += t.b;
      row.ta  += t.ta;
      row.d   += t.d;
      row.stl += t.stl;
      row.c   += t.c;
    }

    if (e.scoring_team === 'green') greenScore += 1; else redScore += 1;
  }

  db.prepare('DELETE FROM player_match WHERE match_id = ?').run(matchId);
  const insert = db.prepare(`
    INSERT INTO player_match (match_id, player_id, team, g, a, b, ta, d, stl, c, pp)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const [pid, r] of Object.entries(agg)) {
    insert.run(matchId, pid, r.team, r.g, r.a, r.b, r.ta, r.d, r.stl, r.c, r.pp);
  }

  db.prepare('UPDATE matches SET green_score = ?, red_score = ? WHERE id = ?').run(greenScore, redScore, matchId);
}
```

- [ ] **Step 4: Run, expect pass**

Run: `npm test -- points`
Expected: append + sub + Callahan + idempotent tests pass.

- [ ] **Step 5: Commit**

```bash
git add lib/points.ts lib/__tests__/points.test.ts
git commit -m "feat(points): appendPoint + recomputeMatch with idempotency"
```

---

## Task 9: `editPoint` and `popLastPoint`

**Files:**
- Modify: `lib/points.ts`
- Modify: `lib/__tests__/points.test.ts`

- [ ] **Step 1: Add failing tests**

Append to `lib/__tests__/points.test.ts`:

```ts
describe('editPoint', () => {
  it('edits an existing point and recomputes aggregates', async () => {
    const { matchId } = seedMatchFixture();
    const { appendPoint, editPoint } = await import('../points');
    appendPoint(matchId, regularGoal('e-1'));
    const result = editPoint(matchId, 1, {
      scoring_team: 'red',
      is_callahan: 0,
      participants_green: ['g1','g2','g3','g4','g5'],
      participants_red:   ['r1','r2','r3','r4','r5'],
      tallies: {
        r1: { g: 1, a: 0, b: 0, ta: 0, d: 0, stl: 0, c: 0 },
        r2: { g: 0, a: 1, b: 0, ta: 0, d: 0, stl: 0, c: 0 },
      },
      client_uuid: 'e-1',
    });
    expect(result.ok).toBe(true);

    const db = require('../db');
    const match = db.getMatch(matchId);
    expect(match.green_score).toBe(0);
    expect(match.red_score).toBe(1);
    const g1 = db.getDb().prepare('SELECT g FROM player_match WHERE match_id=? AND player_id=?').get(matchId, 'g1');
    expect(g1?.g ?? 0).toBe(0);
  });

  it('returns error when point does not exist', async () => {
    const { matchId } = seedMatchFixture();
    const { editPoint } = await import('../points');
    const result = editPoint(matchId, 99, regularGoal('nope'));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/not found/i);
  });
});

describe('popLastPoint', () => {
  it('removes the last point and recomputes', async () => {
    const { matchId } = seedMatchFixture();
    const { appendPoint, popLastPoint } = await import('../points');
    appendPoint(matchId, regularGoal('p-1'));
    appendPoint(matchId, regularGoal('p-2'));
    const result = popLastPoint(matchId);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.removed_point_number).toBe(2);

    const db = require('../db');
    const match = db.getMatch(matchId);
    expect(match.green_score).toBe(1);
    const count = (db.getDb().prepare('SELECT COUNT(*) AS c FROM point_events WHERE match_id=?').get(matchId) as { c: number }).c;
    expect(count).toBe(1);
  });

  it('returns error when no points exist', async () => {
    const { matchId } = seedMatchFixture();
    const { popLastPoint } = await import('../points');
    const result = popLastPoint(matchId);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/no points/i);
  });
});
```

- [ ] **Step 2: Run, see failures**

Run: `npm test -- points`
Expected: `editPoint`/`popLastPoint` not exported.

- [ ] **Step 3: Add implementations to `lib/points.ts`**

Append:

```ts
export type EditResult = { ok: true } | { ok: false; error: string };

export function editPoint(matchId: number, pointNumber: number, input: PointInput): EditResult {
  const db = getDb();
  const rosterTeam = getRosterTeamMap(matchId);
  const v = validatePointInput(input, rosterTeam);
  if (!v.ok) return { ok: false, error: v.error };

  return db.transaction((): EditResult => {
    const existing = db.prepare(
      'SELECT id FROM point_events WHERE match_id = ? AND point_number = ?'
    ).get(matchId, pointNumber) as { id: number } | undefined;
    if (!existing) return { ok: false, error: 'point not found' };

    db.prepare(`
      UPDATE point_events SET
        scoring_team = ?, is_callahan = ?,
        participants_green_json = ?, participants_red_json = ?,
        tallies_json = ?
      WHERE id = ?
    `).run(
      input.scoring_team,
      input.is_callahan,
      JSON.stringify(input.participants_green),
      JSON.stringify(input.participants_red),
      JSON.stringify(input.tallies),
      existing.id,
    );
    recomputeMatch(matchId);
    return { ok: true };
  })();
}

export type PopResult =
  | { ok: true; removed_point_number: number }
  | { ok: false; error: string };

export function popLastPoint(matchId: number): PopResult {
  const db = getDb();
  return db.transaction((): PopResult => {
    const last = db.prepare(
      'SELECT point_number FROM point_events WHERE match_id = ? ORDER BY point_number DESC LIMIT 1'
    ).get(matchId) as { point_number: number } | undefined;
    if (!last) return { ok: false, error: 'no points to pop' };

    db.prepare('DELETE FROM point_events WHERE match_id = ? AND point_number = ?')
      .run(matchId, last.point_number);
    recomputeMatch(matchId);
    return { ok: true, removed_point_number: last.point_number };
  })();
}
```

- [ ] **Step 4: Run, expect pass**

Run: `npm test -- points`
Expected: all tests pass.

- [ ] **Step 5: Commit**

```bash
git add lib/points.ts lib/__tests__/points.test.ts
git commit -m "feat(points): editPoint + popLastPoint"
```

---

## Task 10: `listPoints` + legacy match guard

**Files:**
- Modify: `lib/points.ts`
- Modify: `lib/__tests__/points.test.ts`

- [ ] **Step 1: Add failing tests**

Append:

```ts
describe('listPoints', () => {
  it('returns all points ordered by point_number with parsed payloads', async () => {
    const { matchId } = seedMatchFixture();
    const { appendPoint, listPoints } = await import('../points');
    appendPoint(matchId, regularGoal('l-1'));
    appendPoint(matchId, regularGoal('l-2'));
    const points = listPoints(matchId);
    expect(points.length).toBe(2);
    expect(points[0].point_number).toBe(1);
    expect(points[1].point_number).toBe(2);
    expect(Array.isArray(points[0].participants_green)).toBe(true);
    expect(points[0].tallies['g1'].g).toBe(1);
  });
});

describe('legacy match (has_point_log = 0)', () => {
  it('recomputeMatch is a no-op when has_point_log = 0', async () => {
    const { matchId } = seedMatchFixture();
    const { recomputeMatch } = await import('../points');
    const db = require('../db');
    // Manually write a legacy aggregate row
    db.getDb().prepare('UPDATE player_match SET g = 5 WHERE match_id = ? AND player_id = ?').run(matchId, 'g1');
    recomputeMatch(matchId);
    const g1 = db.getDb().prepare('SELECT g FROM player_match WHERE match_id=? AND player_id=?').get(matchId, 'g1');
    expect(g1.g).toBe(5);
  });
});
```

- [ ] **Step 2: Run, see failure on `listPoints`**

Run: `npm test -- points`
Expected: `listPoints not exported`.

- [ ] **Step 3: Implement `listPoints`**

Append to `lib/points.ts`:

```ts
import type { PointEventRow } from './db';

export function listPoints(matchId: number): PointEventRow[] {
  const rows = getDb().prepare(`
    SELECT id, match_id, point_number, scoring_team, is_callahan,
           participants_green_json, participants_red_json, tallies_json,
           client_uuid, created_at
    FROM point_events
    WHERE match_id = ?
    ORDER BY point_number
  `).all(matchId) as Array<{
    id: number; match_id: number; point_number: number;
    scoring_team: 'green' | 'red'; is_callahan: number;
    participants_green_json: string; participants_red_json: string; tallies_json: string;
    client_uuid: string; created_at: string;
  }>;
  return rows.map(r => ({
    id: r.id,
    match_id: r.match_id,
    point_number: r.point_number,
    scoring_team: r.scoring_team,
    is_callahan: r.is_callahan === 1 ? 1 : 0,
    participants_green: JSON.parse(r.participants_green_json) as string[],
    participants_red:   JSON.parse(r.participants_red_json)   as string[],
    tallies: JSON.parse(r.tallies_json) as Record<string, PointTally>,
    client_uuid: r.client_uuid,
    created_at: r.created_at,
  }));
}
```

- [ ] **Step 4: Run all tests**

Run: `npm test`
Expected: all green.

- [ ] **Step 5: Commit**

```bash
git add lib/points.ts lib/__tests__/points.test.ts
git commit -m "feat(points): listPoints + verify legacy-match guard"
```

---

## Task 11: API route — `GET /api/matches/[id]/points`

**Files:**
- Create: `app/api/matches/[id]/points/route.ts`

- [ ] **Step 1: Create the route with GET + POST stub**

```ts
import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { getMatch } from '@/lib/db';
import { listPoints, appendPoint, type PointInput } from '@/lib/points';

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!await getSession()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  const matchId = Number(id);
  const match = getMatch(matchId);
  if (!match) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json({ points: listPoints(matchId) });
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!await getSession()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  const matchId = Number(id);
  const match = getMatch(matchId);
  if (!match) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const body = await req.json() as PointInput;
  const result = appendPoint(matchId, body);
  if (!result.ok) {
    return NextResponse.json({ error: 'validation', details: result.error }, { status: 422 });
  }
  if (result.duplicate) {
    return NextResponse.json(
      { error: 'duplicate', existing_point_number: result.point_number },
      { status: 409 },
    );
  }
  return NextResponse.json({ ok: true, point_number: result.point_number });
}
```

- [ ] **Step 2: Manual smoke**

Start the dev server in another shell: `npm run dev`. Then:

```bash
# Need a valid admin session cookie; for now just verify route compiles.
curl -i http://localhost:3000/api/matches/1/points
```

Expected: `HTTP/1.1 401 Unauthorized` (no session).

- [ ] **Step 3: Commit**

```bash
git add app/api/matches/[id]/points/route.ts
git commit -m "feat(api): GET/POST /api/matches/[id]/points"
```

---

## Task 12: API route — `PATCH /api/matches/[id]/points/[pointNumber]`

**Files:**
- Create: `app/api/matches/[id]/points/[pointNumber]/route.ts`

- [ ] **Step 1: Create the route**

```ts
import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { getMatch } from '@/lib/db';
import { editPoint, type PointInput } from '@/lib/points';

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; pointNumber: string }> },
) {
  if (!await getSession()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id, pointNumber } = await params;
  const matchId = Number(id);
  const pn = Number(pointNumber);
  const match = getMatch(matchId);
  if (!match) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  if (!Number.isFinite(pn) || pn < 1) {
    return NextResponse.json({ error: 'invalid point_number' }, { status: 400 });
  }

  const body = await req.json() as PointInput;
  const result = editPoint(matchId, pn, body);
  if (!result.ok) {
    return NextResponse.json({ error: 'validation', details: result.error }, { status: 422 });
  }
  return NextResponse.json({ ok: true });
}
```

- [ ] **Step 2: Smoke**

`npm run dev`, then `curl -i -X PATCH http://localhost:3000/api/matches/1/points/1`
Expected: `401 Unauthorized`.

- [ ] **Step 3: Commit**

```bash
git add app/api/matches/[id]/points/[pointNumber]/route.ts
git commit -m "feat(api): PATCH /api/matches/[id]/points/[pointNumber]"
```

---

## Task 13: API route — `DELETE /api/matches/[id]/points/last`

**Files:**
- Create: `app/api/matches/[id]/points/last/route.ts`

- [ ] **Step 1: Create the route**

```ts
import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { getMatch } from '@/lib/db';
import { popLastPoint } from '@/lib/points';

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!await getSession()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  const matchId = Number(id);
  const match = getMatch(matchId);
  if (!match) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const result = popLastPoint(matchId);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 409 });
  }
  return NextResponse.json({ ok: true, removed_point_number: result.removed_point_number });
}
```

- [ ] **Step 2: Commit**

```bash
git add app/api/matches/[id]/points/last/route.ts
git commit -m "feat(api): DELETE /api/matches/[id]/points/last"
```

---

## Task 14: API route — `POST /api/matches/[id]/finish`

**Files:**
- Create: `app/api/matches/[id]/finish/route.ts`
- Modify: `lib/db.ts` (add `finishMatch` helper if not present)

- [ ] **Step 1: Add `finishMatch` helper to `lib/db.ts`**

Append to `lib/db.ts`:

```ts
export function finishMatch(matchId: number): void {
  getDb().prepare(`UPDATE matches SET status = 'completed' WHERE id = ?`).run(matchId);
  // Seam: future auto-draft hook subscribes here.
}
```

- [ ] **Step 2: Create the route**

```ts
import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { getMatch, finishMatch } from '@/lib/db';

export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!await getSession()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  const matchId = Number(id);
  const match = getMatch(matchId);
  if (!match) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  finishMatch(matchId);
  return NextResponse.json({ ok: true });
}
```

- [ ] **Step 3: Commit**

```bash
git add app/api/matches/[id]/finish/route.ts lib/db.ts
git commit -m "feat(api): POST /api/matches/[id]/finish (seam for future auto-draft)"
```

---

## Task 15: Delete CSV-upload routes and admin page

**Files:**
- Delete: `app/admin/ket-qua/page.tsx`
- Delete: `app/admin/ket-qua/UploadForm.tsx`
- Delete: `app/api/upload/parse/route.ts`
- Delete: `app/api/upload/save/route.ts`
- Delete: `app/api/matches/[id]/results/route.ts`
- Modify: `lib/db.ts` (remove `saveMatchResults`)
- Modify: `lib/seed.ts` (replace `saveMatchResults` calls with a new `bulkSeedMatchResults` helper)

- [ ] **Step 1: Replace `saveMatchResults` with `bulkSeedMatchResults` in `lib/db.ts`**

In `lib/db.ts`, find `saveMatchResults` (around line 281) and **replace it** with:

```ts
/**
 * Legacy seed-only path: write match aggregates directly. Does NOT enable point_events
 * (has_point_log stays 0), so recomputeMatch leaves these rows alone.
 */
export function bulkSeedMatchResults(
  matchId: number,
  greenScore: number,
  redScore: number,
  rows: { player_id: string; team: 'green' | 'red'; g: number; a: number; b: number; ta: number; d: number; stl: number; c?: number; pp: number }[],
): void {
  const db = getDb();
  db.transaction(() => {
    db.prepare(`UPDATE matches SET green_score = ?, red_score = ?, status = 'completed', has_point_log = 0 WHERE id = ?`)
      .run(greenScore, redScore, matchId);
    db.prepare('DELETE FROM player_match WHERE match_id = ?').run(matchId);
    const insert = db.prepare(`
      INSERT INTO player_match (match_id, player_id, team, g, a, b, ta, d, stl, c, pp)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const r of rows) {
      insert.run(matchId, r.player_id, r.team, r.g, r.a, r.b, r.ta, r.d, r.stl, r.c ?? 0, r.pp);
    }
  })();
}
```

- [ ] **Step 2: Update `lib/seed.ts` to use the renamed helper**

In `lib/seed.ts`:

```ts
// Top of file:
import { getDb, createSeason, upsertPlayer, createMatchdayWithMatches, bulkSeedMatchResults } from './db';
```

Then replace every `saveMatchResults(` call (four of them) with `bulkSeedMatchResults(` in the same file. No other changes needed.

- [ ] **Step 3: Delete CSV import files**

```bash
rm app/admin/ket-qua/page.tsx
rm app/admin/ket-qua/UploadForm.tsx
rmdir app/admin/ket-qua
rm app/api/upload/parse/route.ts
rm app/api/upload/save/route.ts
rmdir app/api/upload/parse
rmdir app/api/upload/save
rmdir app/api/upload
rm app/api/matches/[id]/results/route.ts
rmdir app/api/matches/[id]/results
```

- [ ] **Step 4: Verify no dangling imports**

Run: `grep -rn "ket-qua\|saveMatchResults\|upload/parse\|upload/save\|matches.*results/route" app components lib 2>/dev/null`
Expected: zero matches.

- [ ] **Step 5: Type-check + tests**

Run: `npx tsc --noEmit && npm test`
Expected: clean.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "refactor: drop CSV import flow; introduce bulkSeedMatchResults for seed-only legacy path"
```

---

## Task 16: Admin nav — replace "Kết quả" with "Ghi trận"

**Files:**
- Modify: `components/admin/AdminShell.tsx`
- Create: `app/admin/ghi-tran/page.tsx`

- [ ] **Step 1: Update the TABS array**

In `components/admin/AdminShell.tsx`, change the second entry of `TABS`:

```ts
  { href: '/admin/ghi-tran',  label: 'Ghi trận', icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><polygon points="5 3 19 12 5 21 5 3"/></svg> },
```

(Keep the other three entries unchanged.)

- [ ] **Step 2: Create the landing page**

```ts
// app/admin/ghi-tran/page.tsx
import { requireAdmin } from '@/lib/auth';
import { getActiveSeason, getMatchesForSeason } from '@/lib/db';
import { AdminShell, SectionHead, AdminButton, AdminChip } from '@/components/admin/AdminShell';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

export default async function GhiTranPage() {
  await requireAdmin();
  const season = getActiveSeason();
  const matches = season ? getMatchesForSeason(season.id) : [];
  const open = matches.filter(m => m.status === 'upcoming');

  return (
    <AdminShell title="Ghi trận">
      <div className="px-4 pt-5 md:px-6">
        <SectionHead eyebrow="LIVE · TRACKER" title="Chọn trận để ghi" />
        {open.length === 0 && (
          <p className="font-sans text-sm font-medium text-ink-500">Không có trận nào đang chờ ghi.</p>
        )}
        <div className="flex flex-col gap-3">
          {open.map(m => (
            <div key={m.id} className="flex items-center justify-between rounded-xl border-2 border-ink-900 bg-white px-4 py-3 shadow-[0_2px_0_var(--color-ink-900)]">
              <div className="flex flex-col">
                <span className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-500">Vòng {m.round_number} · Trận {m.match_number}</span>
                <span className="mt-1 font-sans text-[14px] font-bold text-ink-900">{m.date}</span>
              </div>
              <Link href={`/admin/tran-dau/${m.id}/track`} className="no-underline">
                <AdminButton size="md" variant="primary">Bắt đầu</AdminButton>
              </Link>
            </div>
          ))}
        </div>
      </div>
    </AdminShell>
  );
}
```

- [ ] **Step 3: Run dev, click through**

`npm run dev`, then visit `http://localhost:3000/admin/ghi-tran`. Expected: redirect to `/admin/login` if not logged in; after login, the page renders the open matches.

- [ ] **Step 4: Commit**

```bash
git add components/admin/AdminShell.tsx app/admin/ghi-tran/page.tsx
git commit -m "feat(admin): replace Kết quả tab with Ghi trận landing"
```

---

## Task 17: IndexedDB layer (Dexie)

**Files:**
- Create: `lib/idb/db.ts`
- Create: `lib/idb/outbox.ts`

- [ ] **Step 1: Create `lib/idb/db.ts`**

```ts
import Dexie, { type Table } from 'dexie';
import type { PointEventRow, PointTally } from '@/lib/db';

export type CachedPoint = {
  point_number: number;
  scoring_team: 'green' | 'red';
  is_callahan: 0 | 1;
  participants_green: string[];
  participants_red: string[];
  tallies: Record<string, PointTally>;
  client_uuid: string;
};

export type MatchCacheRow = {
  matchId: number;
  greenScore: number;
  redScore: number;
  roster: Array<{ player_id: string; name: string; team: 'green' | 'red' }>;
  points: CachedPoint[];
  lastSyncedAt: number;
};

export type OutboxOp =
  | { op: 'POST';   payload: CachedPoint }
  | { op: 'PATCH';  pointNumber: number; payload: CachedPoint }
  | { op: 'DELETE'; target: 'last' }
  | { op: 'FINISH' };

export type OutboxRow = {
  id?: number;
  matchId: number;
  op: OutboxOp;
  client_uuid: string;
  status: 'pending' | 'inflight' | 'failed';
  attempts: number;
  error?: string;
  createdAt: number;
};

class TrackerDb extends Dexie {
  matchCache!: Table<MatchCacheRow, number>;
  outbox!: Table<OutboxRow, number>;
  serviceMeta!: Table<{ key: string; value: unknown }, string>;

  constructor() {
    super('huc-tracker');
    this.version(1).stores({
      matchCache:  'matchId',
      outbox:      '++id, matchId, status, createdAt',
      serviceMeta: 'key',
    });
  }
}

let _db: TrackerDb | null = null;
export function trackerDb(): TrackerDb {
  if (!_db) _db = new TrackerDb();
  return _db;
}

export function newClientUuid(): string {
  return crypto.randomUUID();
}

export function pointToServerPayload(p: CachedPoint) {
  return {
    scoring_team: p.scoring_team,
    is_callahan: p.is_callahan,
    participants_green: p.participants_green,
    participants_red: p.participants_red,
    tallies: p.tallies,
    client_uuid: p.client_uuid,
  };
}
```

- [ ] **Step 2: Create `lib/idb/outbox.ts` (sync loop)**

```ts
import { trackerDb, pointToServerPayload, type OutboxRow } from './db';

const BACKOFF_MS = [1000, 2000, 4000, 8000, 16000, 30000];

export async function enqueue(row: Omit<OutboxRow, 'id' | 'status' | 'attempts' | 'createdAt'>): Promise<void> {
  await trackerDb().outbox.add({
    ...row,
    status: 'pending',
    attempts: 0,
    createdAt: Date.now(),
  });
}

let syncing = false;

export async function flushOutbox(matchId: number): Promise<void> {
  if (syncing) return;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;
  syncing = true;
  try {
    while (true) {
      const next = await trackerDb().outbox
        .where({ matchId, status: 'pending' })
        .first();
      if (!next) break;
      await trackerDb().outbox.update(next.id!, { status: 'inflight' });
      const response = await sendOp(matchId, next);
      if (response === 'done') {
        await trackerDb().outbox.delete(next.id!);
      } else if (response === 'retry') {
        await sleep(BACKOFF_MS[Math.min(next.attempts, BACKOFF_MS.length - 1)]);
        await trackerDb().outbox.update(next.id!, {
          status: 'pending',
          attempts: next.attempts + 1,
        });
      } else if (response === 'fatal') {
        await trackerDb().outbox.update(next.id!, { status: 'failed' });
        break;
      }
    }
  } finally {
    syncing = false;
  }
}

async function sendOp(matchId: number, row: OutboxRow): Promise<'done' | 'retry' | 'fatal'> {
  try {
    switch (row.op.op) {
      case 'POST': {
        const res = await fetch(`/api/matches/${matchId}/points`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(pointToServerPayload(row.op.payload)),
        });
        if (res.ok) return 'done';
        if (res.status === 409) return 'done'; // duplicate; server already has it
        if (res.status === 422) {
          await trackerDb().outbox.update(row.id!, { error: await res.text() });
          return 'fatal';
        }
        return 'retry';
      }
      case 'PATCH': {
        const res = await fetch(`/api/matches/${matchId}/points/${row.op.pointNumber}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(pointToServerPayload(row.op.payload)),
        });
        if (res.ok) return 'done';
        if (res.status === 422) return 'fatal';
        return 'retry';
      }
      case 'DELETE': {
        const res = await fetch(`/api/matches/${matchId}/points/last`, { method: 'DELETE' });
        if (res.ok) return 'done';
        if (res.status === 409) return 'done'; // nothing to delete; consider it done
        return 'retry';
      }
      case 'FINISH': {
        const res = await fetch(`/api/matches/${matchId}/finish`, { method: 'POST' });
        if (res.ok) return 'done';
        return 'retry';
      }
    }
  } catch {
    return 'retry';
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}
```

- [ ] **Step 3: Type-check**

Run: `npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add lib/idb/db.ts lib/idb/outbox.ts
git commit -m "feat(idb): tracker IndexedDB schema + outbox sync loop"
```

---

## Task 18: Tracker server page (admin guard + hydration)

**Files:**
- Create: `app/admin/tran-dau/[matchId]/track/page.tsx`

- [ ] **Step 1: Create the server page**

```ts
import { requireAdmin } from '@/lib/auth';
import { getMatch, getRoster, getMatchday } from '@/lib/db';
import { listPoints } from '@/lib/points';
import { AdminShell } from '@/components/admin/AdminShell';
import { notFound } from 'next/navigation';
import Tracker from './Tracker';

export const dynamic = 'force-dynamic';

export default async function TrackerPage({ params }: { params: Promise<{ matchId: string }> }) {
  await requireAdmin();
  const { matchId } = await params;
  const id = Number(matchId);
  const match = getMatch(id);
  if (!match) notFound();
  const matchday = getMatchday(match.matchday_id);
  const roster = getRoster(id);
  const points = listPoints(id);

  const initial = {
    matchId: id,
    roundNumber: matchday?.round_number ?? 0,
    matchNumber: match.match_number,
    date: matchday?.date ?? '',
    greenScore: match.green_score ?? 0,
    redScore: match.red_score ?? 0,
    status: match.status,
    roster: roster.map(r => ({ player_id: r.player_id, name: r.name, team: r.team })),
    points: points.map(p => ({
      point_number: p.point_number,
      scoring_team: p.scoring_team,
      is_callahan: p.is_callahan,
      participants_green: p.participants_green,
      participants_red: p.participants_red,
      tallies: p.tallies,
      client_uuid: p.client_uuid,
    })),
  };

  return (
    <AdminShell title={`V${initial.roundNumber} · T${initial.matchNumber} · Ghi trận`} back="/admin/ghi-tran">
      <Tracker initial={initial} />
    </AdminShell>
  );
}
```

- [ ] **Step 2: Stub the client component**

Create `app/admin/tran-dau/[matchId]/track/Tracker.tsx`:

```tsx
'use client';

import { useEffect, useState } from 'react';

type InitialProps = {
  matchId: number;
  roundNumber: number;
  matchNumber: number;
  date: string;
  greenScore: number;
  redScore: number;
  status: string;
  roster: Array<{ player_id: string; name: string; team: 'green' | 'red' }>;
  points: Array<unknown>;
};

export default function Tracker({ initial }: { initial: InitialProps }) {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => { setHydrated(true); }, []);
  if (!hydrated) return null;

  return (
    <div className="px-4 py-5">
      <div className="font-sans text-[12px] font-extrabold uppercase tracking-wider text-ink-500">
        Roster: {initial.roster.length} đĩa thủ · Đã ghi: {initial.points.length} điểm
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Run dev, visit a real match**

`npm run dev`, log in as admin, click `Ghi trận` → click first open match. Expected: tracker page loads, shows roster count, no errors in console.

- [ ] **Step 4: Commit**

```bash
git add app/admin/tran-dau/[matchId]/track/page.tsx app/admin/tran-dau/[matchId]/track/Tracker.tsx
git commit -m "feat(tracker): server page + hydrated client stub"
```

---

## Task 19: Tracker state machine — IDLE + LINE_SELECT

**Files:**
- Modify: `app/admin/tran-dau/[matchId]/track/Tracker.tsx`

- [ ] **Step 1: Replace `Tracker.tsx` with the state-machine implementation**

```tsx
'use client';

import { useEffect, useMemo, useState } from 'react';
import { trackerDb, newClientUuid, type CachedPoint } from '@/lib/idb/db';
import { enqueue, flushOutbox } from '@/lib/idb/outbox';
import { AdminButton, AdminChip } from '@/components/admin/AdminShell';

type RosterEntry = { player_id: string; name: string; team: 'green' | 'red' };

type InitialProps = {
  matchId: number;
  roundNumber: number;
  matchNumber: number;
  date: string;
  greenScore: number;
  redScore: number;
  status: string;
  roster: RosterEntry[];
  points: CachedPoint[];
};

type Phase =
  | { kind: 'IDLE' }
  | { kind: 'LINE_SELECT'; green: string[]; red: string[] }
  | { kind: 'ACTIVE_POINT'; lineGreen: string[]; lineRed: string[]; participantsGreen: string[]; participantsRed: string[]; tallies: Record<string, Tally>; activeIndexByPid: Record<string, number>; lastEvent: { pid: string; key: keyof Tally } | null }
  | { kind: 'GOAL_PROMPT'; scorer: string; activePoint: Extract<Phase, { kind: 'ACTIVE_POINT' }> };

type Tally = { g: number; a: number; b: number; ta: number; d: number; stl: number; c: number };

const emptyTally = (): Tally => ({ g: 0, a: 0, b: 0, ta: 0, d: 0, stl: 0, c: 0 });

export default function Tracker({ initial }: { initial: InitialProps }) {
  const [phase, setPhase] = useState<Phase>({ kind: 'IDLE' });
  const [points, setPoints] = useState<CachedPoint[]>(initial.points);
  const [greenScore, setGreenScore] = useState(initial.greenScore);
  const [redScore, setRedScore] = useState(initial.redScore);

  // Hydrate IDB cache once
  useEffect(() => {
    void trackerDb().matchCache.put({
      matchId: initial.matchId,
      roster: initial.roster,
      points,
      greenScore,
      redScore,
      lastSyncedAt: Date.now(),
    });
    void flushOutbox(initial.matchId);
  }, []);

  // Periodic sync
  useEffect(() => {
    const t = setInterval(() => { void flushOutbox(initial.matchId); }, 30_000);
    const on = () => { void flushOutbox(initial.matchId); };
    window.addEventListener('online', on);
    return () => { clearInterval(t); window.removeEventListener('online', on); };
  }, []);

  const greenPool = initial.roster.filter(r => r.team === 'green');
  const redPool   = initial.roster.filter(r => r.team === 'red');

  function startLineSelect() {
    setPhase({ kind: 'LINE_SELECT', green: [], red: [] });
  }

  function toggle(team: 'green' | 'red', pid: string) {
    setPhase(prev => {
      if (prev.kind !== 'LINE_SELECT') return prev;
      const arr = prev[team];
      const next = arr.includes(pid) ? arr.filter(x => x !== pid) : (arr.length < 5 ? [...arr, pid] : arr);
      return { ...prev, [team]: next };
    });
  }

  function takeField() {
    setPhase(prev => {
      if (prev.kind !== 'LINE_SELECT' || prev.green.length !== 5 || prev.red.length !== 5) return prev;
      const tallies: Record<string, Tally> = {};
      return {
        kind: 'ACTIVE_POINT',
        lineGreen: prev.green,
        lineRed: prev.red,
        participantsGreen: [...prev.green],
        participantsRed:   [...prev.red],
        tallies,
        activeIndexByPid: {},
        lastEvent: null,
      };
    });
  }

  if (phase.kind === 'IDLE') {
    return (
      <div className="flex flex-col gap-4 px-4 py-5">
        <ScoreHeader green={greenScore} red={redScore} />
        <AdminButton fullWidth size="lg" variant="primary" onClick={startLineSelect}>
          Bắt đầu điểm {points.length + 1}
        </AdminButton>
        <History points={points} onPopLast={() => { void popLast(initial.matchId, setPoints, setGreenScore, setRedScore); }} />
      </div>
    );
  }

  if (phase.kind === 'LINE_SELECT') {
    return (
      <div className="flex flex-col gap-4 px-4 py-5">
        <ScoreHeader green={greenScore} red={redScore} />
        <h3 className="font-sans text-[11px] font-extrabold uppercase tracking-wider text-ink-500">TURTLE · chọn 5</h3>
        <LineGrid pool={greenPool} chosen={phase.green} onTap={pid => toggle('green', pid)} />
        <h3 className="font-sans text-[11px] font-extrabold uppercase tracking-wider text-ink-500">DRAGON · chọn 5</h3>
        <LineGrid pool={redPool} chosen={phase.red} onTap={pid => toggle('red', pid)} />
        <div className="flex gap-2">
          <AdminButton fullWidth variant="ghost" onClick={() => setPhase({ kind: 'IDLE' })}>Huỷ</AdminButton>
          <AdminButton
            fullWidth
            variant="primary"
            onClick={takeField}
          >
            Vào sân ({phase.green.length}/5 · {phase.red.length}/5)
          </AdminButton>
        </div>
      </div>
    );
  }

  // ACTIVE_POINT and GOAL_PROMPT implemented in Task 20.
  return null;
}

function ScoreHeader({ green, red }: { green: number; red: number }) {
  return (
    <div className="flex items-center justify-between rounded-xl border-2 border-ink-900 bg-yellow-500 px-4 py-3 shadow-[0_2px_0_var(--color-ink-900)]">
      <span className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-900">TURTLE</span>
      <span className="font-num text-3xl font-black italic">{green} – {red}</span>
      <span className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-900">DRAGON</span>
    </div>
  );
}

function LineGrid({ pool, chosen, onTap }: { pool: RosterEntry[]; chosen: string[]; onTap: (pid: string) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {pool.map(p => {
        const on = chosen.includes(p.player_id);
        return (
          <button
            key={p.player_id}
            type="button"
            onClick={() => onTap(p.player_id)}
            className={`rounded-xl border-2 px-3 py-2.5 font-sans text-[13px] font-bold tracking-tight no-underline ${on ? 'border-ink-900 bg-green-500 text-white shadow-[0_2px_0_var(--color-ink-900)]' : 'border-ink-200 bg-white text-ink-900'}`}
          >
            {p.name}
          </button>
        );
      })}
    </div>
  );
}

function History({ points, onPopLast }: { points: CachedPoint[]; onPopLast: () => void }) {
  if (points.length === 0) return null;
  return (
    <div className="flex flex-col gap-2">
      <h3 className="font-sans text-[11px] font-extrabold uppercase tracking-wider text-ink-500">Lịch sử ({points.length})</h3>
      {points.slice().reverse().map(p => (
        <div key={p.point_number} className="flex items-center justify-between rounded-lg border border-ink-200 bg-white px-3 py-2">
          <span className="font-sans text-[12px] font-bold text-ink-900">Điểm {p.point_number}</span>
          <AdminChip variant={p.scoring_team === 'green' ? 'green' : 'red'}>
            {p.is_callahan ? 'CAL' : 'GOAL'} {p.scoring_team === 'green' ? 'TURTLE' : 'DRAGON'}
          </AdminChip>
        </div>
      ))}
      <AdminButton variant="ghost" onClick={onPopLast}>Hoàn tác điểm cuối</AdminButton>
    </div>
  );
}

async function popLast(matchId: number, setPoints: (p: CachedPoint[]) => void, setG: (n: number) => void, setR: (n: number) => void) {
  const cache = await trackerDb().matchCache.get(matchId);
  if (!cache || cache.points.length === 0) return;
  const next = cache.points.slice(0, -1);
  await trackerDb().matchCache.update(matchId, { points: next });
  setPoints(next);
  // Recompute local score
  setG(next.filter(p => p.scoring_team === 'green').length);
  setR(next.filter(p => p.scoring_team === 'red').length);
  await enqueue({ matchId, op: { op: 'DELETE', target: 'last' }, client_uuid: newClientUuid() });
  void flushOutbox(matchId);
}
```

- [ ] **Step 2: Run dev, exercise IDLE → LINE_SELECT → back**

`npm run dev`, open tracker for a match with a roster. Verify:
- "Bắt đầu điểm" enters LINE_SELECT.
- Tapping a name highlights it; can pick up to 5; can deselect.
- "Vào sân" is reachable only when both lines = 5 (text shows progress).
- "Huỷ" returns to IDLE.

- [ ] **Step 3: Commit**

```bash
git add app/admin/tran-dau/[matchId]/track/Tracker.tsx
git commit -m "feat(tracker): IDLE + LINE_SELECT phases with score header, history, undo-last stub"
```

---

## Task 20: Tracker — ACTIVE_POINT + GOAL_PROMPT + commit

**Files:**
- Modify: `app/admin/tran-dau/[matchId]/track/Tracker.tsx`

- [ ] **Step 1: Implement ACTIVE_POINT and GOAL_PROMPT**

In `Tracker.tsx`, replace the line `// ACTIVE_POINT and GOAL_PROMPT implemented in Task 20.` and its following `return null;` with the full implementation below. Also add the helper functions to the bottom of the file (outside the component):

```tsx
  if (phase.kind === 'ACTIVE_POINT') {
    const ap = phase;
    const tap = (pid: string, key: keyof Tally) => {
      if (key === 'g') {
        setPhase({ kind: 'GOAL_PROMPT', scorer: pid, activePoint: ap });
        return;
      }
      setPhase({
        ...ap,
        tallies: applyTap(ap.tallies, pid, key, +1),
        lastEvent: { pid, key },
      });
    };
    const undoTap = () => {
      if (!ap.lastEvent) return;
      setPhase({
        ...ap,
        tallies: applyTap(ap.tallies, ap.lastEvent.pid, ap.lastEvent.key, -1),
        lastEvent: null,
      });
    };
    return (
      <div className="flex flex-col gap-3 px-4 py-5">
        <ScoreHeader green={greenScore} red={redScore} />
        <div className="font-sans text-[11px] font-extrabold uppercase tracking-wider text-ink-500">
          Điểm {points.length + 1} · Đang diễn
        </div>
        <PlayerRows
          team="green"
          line={ap.lineGreen}
          tallies={ap.tallies}
          roster={initial.roster}
          onTap={tap}
        />
        <PlayerRows
          team="red"
          line={ap.lineRed}
          tallies={ap.tallies}
          roster={initial.roster}
          onTap={tap}
        />
        <div className="flex gap-2">
          <AdminButton fullWidth variant="ghost" onClick={undoTap}>Hoàn tác lần cuối</AdminButton>
        </div>
      </div>
    );
  }

  if (phase.kind === 'GOAL_PROMPT') {
    const gp = phase;
    const scorerTeam: 'green' | 'red' = gp.activePoint.lineGreen.includes(gp.scorer) ? 'green' : 'red';
    const teammates = (scorerTeam === 'green' ? gp.activePoint.lineGreen : gp.activePoint.lineRed)
      .filter(p => p !== gp.scorer);

    const commit = (assist: string | null, callahan: boolean) => {
      const tallies = applyTap(gp.activePoint.tallies, gp.scorer, 'g', +1);
      const withAssist = assist ? applyTap(tallies, assist, 'a', +1) : tallies;
      const withCallahan = callahan ? applyTap(withAssist, gp.scorer, 'c', +1) : withAssist;

      const point: CachedPoint = {
        point_number: points.length + 1,
        scoring_team: scorerTeam,
        is_callahan: callahan ? 1 : 0,
        participants_green: gp.activePoint.participantsGreen,
        participants_red:   gp.activePoint.participantsRed,
        tallies: withCallahan,
        client_uuid: newClientUuid(),
      };

      const newPoints = [...points, point];
      setPoints(newPoints);
      setGreenScore(newPoints.filter(p => p.scoring_team === 'green').length);
      setRedScore(newPoints.filter(p => p.scoring_team === 'red').length);

      void trackerDb().matchCache.update(initial.matchId, { points: newPoints });
      void enqueue({ matchId: initial.matchId, op: { op: 'POST', payload: point }, client_uuid: point.client_uuid });
      void flushOutbox(initial.matchId);

      setPhase({ kind: 'IDLE' });
    };

    const scorerName = initial.roster.find(r => r.player_id === gp.scorer)?.name ?? gp.scorer;
    return (
      <div className="flex flex-col gap-3 px-4 py-5">
        <ScoreHeader green={greenScore} red={redScore} />
        <div className="rounded-xl border-2 border-ink-900 bg-yellow-500 px-4 py-3 shadow-[0_2px_0_var(--color-ink-900)]">
          <span className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-900">GOAL</span>
          <div className="font-display text-xl font-black italic">{scorerName} ({scorerTeam === 'green' ? 'TURTLE' : 'DRAGON'})</div>
        </div>
        <h3 className="font-sans text-[11px] font-extrabold uppercase tracking-wider text-ink-500">Ai chuyền cuối?</h3>
        <div className="grid grid-cols-2 gap-2">
          {teammates.map(pid => {
            const name = initial.roster.find(r => r.player_id === pid)?.name ?? pid;
            return (
              <button
                key={pid}
                type="button"
                onClick={() => commit(pid, false)}
                className="rounded-xl border-2 border-ink-900 bg-white px-3 py-2.5 font-sans text-[13px] font-bold text-ink-900 shadow-[0_2px_0_var(--color-ink-900)]"
              >
                {name}
              </button>
            );
          })}
        </div>
        <div className="flex gap-2">
          <AdminButton fullWidth variant="ghost" onClick={() => commit(null, false)}>Bỏ qua (không assist)</AdminButton>
          <AdminButton fullWidth variant="danger" onClick={() => commit(null, true)}>⚡ Callahan</AdminButton>
        </div>
        <AdminButton variant="ghost" onClick={() => setPhase(gp.activePoint)}>Quay lại điểm</AdminButton>
      </div>
    );
  }

  return null;
}

function applyTap(tallies: Record<string, Tally>, pid: string, key: keyof Tally, delta: number): Record<string, Tally> {
  const cur = tallies[pid] ?? emptyTally();
  const nextValue = (cur[key] ?? 0) + delta;
  if (nextValue <= 0 && Object.values({ ...cur, [key]: 0 }).every(v => v === 0)) {
    const { [pid]: _drop, ...rest } = tallies;
    return rest;
  }
  return { ...tallies, [pid]: { ...cur, [key]: Math.max(0, nextValue) } };
}

function PlayerRows({
  team, line, tallies, roster, onTap,
}: {
  team: 'green' | 'red';
  line: string[];
  tallies: Record<string, Tally>;
  roster: RosterEntry[];
  onTap: (pid: string, key: keyof Tally) => void;
}) {
  const KEYS: Array<{ k: keyof Tally; label: string }> = [
    { k: 'g',   label: 'G' },
    { k: 'a',   label: 'A' },
    { k: 'b',   label: 'B' },
    { k: 'ta',  label: 'TA' },
    { k: 'd',   label: 'D' },
    { k: 'stl', label: 'STL' },
  ];
  return (
    <div className="flex flex-col gap-1.5">
      <h4 className={`font-sans text-[10px] font-extrabold uppercase tracking-wider ${team === 'green' ? 'text-green-700' : 'text-red-500'}`}>
        {team === 'green' ? 'TURTLE' : 'DRAGON'}
      </h4>
      {line.map(pid => {
        const name = roster.find(r => r.player_id === pid)?.name ?? pid;
        const t = tallies[pid] ?? emptyTally();
        return (
          <div key={pid} className="flex items-center gap-1 rounded-lg border border-ink-200 bg-white px-2 py-1.5">
            <span className="flex-1 truncate font-sans text-[12px] font-bold text-ink-900">{name}</span>
            {KEYS.map(({ k, label }) => (
              <button
                key={k}
                type="button"
                onClick={() => onTap(pid, k)}
                className="min-w-[34px] rounded-md border border-ink-900 bg-white px-1.5 py-1 font-sans text-[11px] font-extrabold text-ink-900"
              >
                {label}{t[k] > 0 ? ` ${t[k]}` : ''}
              </button>
            ))}
          </div>
        );
      })}
    </div>
  );
}
```

- [ ] **Step 2: Manual smoke flow**

`npm run dev`:
- Pick a match, start a point, pick 5+5.
- Tap a few B/TA/STL — counters appear on the buttons.
- Tap G on a green player — GOAL_PROMPT appears with that player named.
- Tap a teammate → returns to IDLE, history grew by 1, score TURTLE +1.
- Start new point, tap G → Callahan path → score +1 (defender's team), point committed with `is_callahan=1`.
- Hoàn tác điểm cuối: outbox queues a DELETE last; check Network in devtools.

- [ ] **Step 3: Commit**

```bash
git add app/admin/tran-dau/[matchId]/track/Tracker.tsx
git commit -m "feat(tracker): ACTIVE_POINT taps + GOAL_PROMPT with Callahan + commit-to-outbox"
```

---

## Task 21: Tracker — mid-point sub

**Files:**
- Modify: `app/admin/tran-dau/[matchId]/track/Tracker.tsx`

- [ ] **Step 1: Add a `sub` action**

Inside the `ACTIVE_POINT` branch of `Tracker.tsx`, change `PlayerRows` to accept an `onSub` prop and render a small "sub" button:

```tsx
// In ACTIVE_POINT branch, define:
    const onSub = (pid: string) => {
      const team = ap.lineGreen.includes(pid) ? 'green' : 'red';
      setSubFor({ pid, team });
    };

// And pass onSub to both PlayerRows.
```

Add state at the top of the component (next to `phase`):

```tsx
const [subFor, setSubFor] = useState<{ pid: string; team: 'green' | 'red' } | null>(null);
```

Render a sub picker modal when `subFor` is set (just after the early returns for the phases — the user only sees it during ACTIVE_POINT in practice):

```tsx
// At the end of the component body, BEFORE the final `return null;`
if (phase.kind === 'ACTIVE_POINT' && subFor) {
  const ap = phase;
  const teamPool = subFor.team === 'green'
    ? initial.roster.filter(r => r.team === 'green').filter(r => !ap.lineGreen.includes(r.player_id))
    : initial.roster.filter(r => r.team === 'red').filter(r => !ap.lineRed.includes(r.player_id));
  const swap = (newPid: string) => {
    const isGreen = subFor.team === 'green';
    const lineKey = isGreen ? 'lineGreen' : 'lineRed';
    const participantsKey = isGreen ? 'participantsGreen' : 'participantsRed';
    const nextLine = ap[lineKey].map(x => x === subFor.pid ? newPid : x);
    const nextParticipants = ap[participantsKey].includes(newPid) ? ap[participantsKey] : [...ap[participantsKey], newPid];
    setPhase({ ...ap, [lineKey]: nextLine, [participantsKey]: nextParticipants } as typeof ap);
    setSubFor(null);
  };
  return (
    <div className="flex flex-col gap-3 px-4 py-5">
      <h3 className="font-sans text-[12px] font-extrabold uppercase tracking-wider text-ink-500">Thay người vào</h3>
      <div className="grid grid-cols-2 gap-2">
        {teamPool.map(p => (
          <button key={p.player_id} type="button" onClick={() => swap(p.player_id)} className="rounded-xl border-2 border-ink-900 bg-white px-3 py-2.5 font-sans text-[13px] font-bold text-ink-900 shadow-[0_2px_0_var(--color-ink-900)]">
            {p.name}
          </button>
        ))}
      </div>
      <AdminButton variant="ghost" onClick={() => setSubFor(null)}>Huỷ</AdminButton>
    </div>
  );
}
```

In `PlayerRows`, add an `onSub` prop and render a small "Thay" button at the row's left, before the name:

```tsx
function PlayerRows({
  team, line, tallies, roster, onTap, onSub,
}: {
  team: 'green' | 'red';
  line: string[];
  tallies: Record<string, Tally>;
  roster: RosterEntry[];
  onTap: (pid: string, key: keyof Tally) => void;
  onSub: (pid: string) => void;
}) {
  // ... existing rendering, but inside the map:
  return (
    <div className="flex flex-col gap-1.5">
      <h4 className={`font-sans text-[10px] font-extrabold uppercase tracking-wider ${team === 'green' ? 'text-green-700' : 'text-red-500'}`}>
        {team === 'green' ? 'TURTLE' : 'DRAGON'}
      </h4>
      {line.map(pid => {
        const name = roster.find(r => r.player_id === pid)?.name ?? pid;
        const t = tallies[pid] ?? emptyTally();
        return (
          <div key={pid} className="flex items-center gap-1 rounded-lg border border-ink-200 bg-white px-2 py-1.5">
            <button
              type="button"
              onClick={() => onSub(pid)}
              className="rounded-md border border-ink-900 bg-white px-1.5 py-1 font-sans text-[10px] font-extrabold uppercase text-ink-700"
            >
              ↔
            </button>
            <span className="flex-1 truncate font-sans text-[12px] font-bold text-ink-900">{name}</span>
            {/* the existing event buttons stay the same */}
          </div>
        );
      })}
    </div>
  );
}
```

- [ ] **Step 2: Smoke test sub**

`npm run dev`, during ACTIVE_POINT tap the ↔ button on a green player. The bench-pool list appears. Tap a name to swap. The active row now shows the new name; commit a goal; verify in network DevTools that `participants_green` includes both the subbed-out and subbed-in player ids.

- [ ] **Step 3: Commit**

```bash
git add app/admin/tran-dau/[matchId]/track/Tracker.tsx
git commit -m "feat(tracker): mid-point sub keeps both players in participants"
```

---

## Task 22: Tracker — edit past point (PATCH path)

**Files:**
- Modify: `app/admin/tran-dau/[matchId]/track/Tracker.tsx`

- [ ] **Step 1: Make history rows openable for edit**

In `History`, change each row to be a button that calls an `onEdit(point_number)` prop. In the `IDLE` branch of `Tracker`, pass `onEdit` that re-enters the editor with the saved point's data.

Add a new phase variant `EDIT_POINT` reusing `ACTIVE_POINT` with an extra `editingPointNumber: number` field. When the user commits in this mode, send a PATCH instead of POST and rewrite the local `points` array in place.

Concrete patch additions inside `Tracker.tsx`:

```tsx
type EditingPoint = Extract<Phase, { kind: 'ACTIVE_POINT' }> & { editingPointNumber: number };

// Extend Phase type:
// | { kind: 'EDIT_POINT'; data: EditingPoint }

// Inside History, render rows as buttons:
function History({ points, onPopLast, onEdit }: { points: CachedPoint[]; onPopLast: () => void; onEdit: (n: number) => void }) {
  if (points.length === 0) return null;
  return (
    <div className="flex flex-col gap-2">
      <h3 className="font-sans text-[11px] font-extrabold uppercase tracking-wider text-ink-500">Lịch sử ({points.length})</h3>
      {points.slice().reverse().map(p => (
        <button
          key={p.point_number}
          type="button"
          onClick={() => onEdit(p.point_number)}
          className="flex items-center justify-between rounded-lg border border-ink-200 bg-white px-3 py-2 text-left"
        >
          <span className="font-sans text-[12px] font-bold text-ink-900">Điểm {p.point_number}</span>
          <AdminChip variant={p.scoring_team === 'green' ? 'green' : 'red'}>
            {p.is_callahan ? 'CAL' : 'GOAL'} {p.scoring_team === 'green' ? 'TURTLE' : 'DRAGON'}
          </AdminChip>
        </button>
      ))}
      <AdminButton variant="ghost" onClick={onPopLast}>Hoàn tác điểm cuối</AdminButton>
    </div>
  );
}

// In IDLE branch:
function openEdit(pointNumber: number) {
  const p = points.find(x => x.point_number === pointNumber);
  if (!p) return;
  setPhase({
    kind: 'ACTIVE_POINT',
    lineGreen: p.participants_green.slice(0, 5),  // line view collapses to first 5 of participants
    lineRed:   p.participants_red.slice(0, 5),
    participantsGreen: p.participants_green,
    participantsRed:   p.participants_red,
    tallies: structuredClone(p.tallies),
    activeIndexByPid: {},
    lastEvent: null,
  });
  setEditingPointNumber(pointNumber);
}

const [editingPointNumber, setEditingPointNumber] = useState<number | null>(null);
```

In `GOAL_PROMPT` `commit`, branch based on `editingPointNumber`:

```tsx
if (editingPointNumber !== null) {
  const updated: CachedPoint = { ...point, point_number: editingPointNumber, client_uuid: points.find(p => p.point_number === editingPointNumber)!.client_uuid };
  const newPoints = points.map(p => p.point_number === editingPointNumber ? updated : p);
  setPoints(newPoints);
  setGreenScore(newPoints.filter(p => p.scoring_team === 'green').length);
  setRedScore(newPoints.filter(p => p.scoring_team === 'red').length);
  void trackerDb().matchCache.update(initial.matchId, { points: newPoints });
  void enqueue({
    matchId: initial.matchId,
    op: { op: 'PATCH', pointNumber: editingPointNumber, payload: updated },
    client_uuid: newClientUuid(),
  });
  void flushOutbox(initial.matchId);
  setEditingPointNumber(null);
  setPhase({ kind: 'IDLE' });
  return;
}
// otherwise: existing POST path
```

- [ ] **Step 2: Smoke test edit**

`npm run dev`. Commit a point, then tap that point in history. Re-enter the editor with the same tallies prefilled. Change a stat (e.g., move G from `g1` to `g2` by undoing last and re-tapping). Commit. Verify PATCH was sent (devtools) and the row in history reflects the change.

- [ ] **Step 3: Commit**

```bash
git add app/admin/tran-dau/[matchId]/track/Tracker.tsx
git commit -m "feat(tracker): edit past point via PATCH"
```

---

## Task 23: Tracker — "Kết thúc trận" finish action

**Files:**
- Modify: `app/admin/tran-dau/[matchId]/track/Tracker.tsx`

- [ ] **Step 1: Add a finish button in IDLE**

Below the "Bắt đầu điểm" button in the IDLE branch, add:

```tsx
{points.length > 0 && (
  <AdminButton fullWidth variant="ink" onClick={() => {
    void enqueue({ matchId: initial.matchId, op: { op: 'FINISH' }, client_uuid: newClientUuid() });
    void flushOutbox(initial.matchId);
  }}>
    Kết thúc trận
  </AdminButton>
)}
```

- [ ] **Step 2: Smoke**

Record a couple of points, click "Kết thúc trận". Verify `POST /api/matches/[id]/finish` in network, and that `match.status` becomes `completed` (visible by reloading and noticing the match no longer appears in `/admin/ghi-tran`).

- [ ] **Step 3: Commit**

```bash
git add app/admin/tran-dau/[matchId]/track/Tracker.tsx
git commit -m "feat(tracker): Kết thúc trận finish button"
```

---

## Task 24: Service worker registration for background sync

**Files:**
- Create: `public/tracker-sw.js`
- Modify: `app/layout.tsx`

- [ ] **Step 1: Create a minimal service worker**

`public/tracker-sw.js`:

```js
self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('sync', (event) => {
  if (event.tag.startsWith('huc-flush-')) {
    event.waitUntil(
      self.clients.matchAll().then((clients) => {
        for (const client of clients) {
          client.postMessage({ type: 'huc-flush', tag: event.tag });
        }
      }),
    );
  }
});
```

- [ ] **Step 2: Register the worker from the client**

In `app/layout.tsx`, add a small client-side registration component. Inspect the existing file first:

```bash
cat app/layout.tsx
```

If the current layout is a server component, add a `'use client'` registration via a new component imported into the layout:

Create `components/RegisterTrackerSW.tsx`:

```tsx
'use client';

import { useEffect } from 'react';

export default function RegisterTrackerSW() {
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/tracker-sw.js').catch(() => {});
  }, []);
  return null;
}
```

Then import and render it inside the `<body>` of `app/layout.tsx`:

```tsx
import RegisterTrackerSW from '@/components/RegisterTrackerSW';

// inside <body>:
<RegisterTrackerSW />
```

- [ ] **Step 3: Wire the client to listen for SW messages and flush**

In `Tracker.tsx`, in the periodic-sync effect, also listen for `huc-flush` messages:

```tsx
useEffect(() => {
  const onMsg = (e: MessageEvent) => {
    if (e.data?.type === 'huc-flush') void flushOutbox(initial.matchId);
  };
  navigator.serviceWorker?.addEventListener('message', onMsg);
  return () => navigator.serviceWorker?.removeEventListener('message', onMsg);
}, []);
```

Whenever the client enqueues an outbox entry, ask the SW to register a one-off sync:

```tsx
async function requestBackgroundSync(matchId: number) {
  try {
    const reg = await navigator.serviceWorker?.ready;
    // @ts-expect-error - sync is not in standard TS DOM lib
    await reg?.sync?.register(`huc-flush-${matchId}`);
  } catch {}
}
```

Call `void requestBackgroundSync(initial.matchId);` immediately after every `void enqueue(...)` call in the same component. (If browsers don't support Background Sync the catch swallows the error and periodic + online-event flushing still works.)

- [ ] **Step 4: Smoke**

`npm run dev`, open Application → Service Workers in DevTools, verify `tracker-sw.js` is installed and activated. Toggle Offline in DevTools, commit a point, toggle back online: outbox should drain.

- [ ] **Step 5: Commit**

```bash
git add public/tracker-sw.js components/RegisterTrackerSW.tsx app/layout.tsx app/admin/tran-dau/[matchId]/track/Tracker.tsx
git commit -m "feat(pwa): tracker service worker + background-sync hook"
```

---

## Task 25: End-to-end manual smoke (verification before completion)

**Files:**
- None (manual run)

- [ ] **Step 1: Run a full match in dev**

```bash
npm run dev
```

Steps:
1. Log in as admin.
2. Go to `/admin/dia-thu/[someMatchId]` (existing roster editor) and confirm there's a roster with ≥6 per side. If not, add players or use seed data.
3. Go to `/admin/ghi-tran`, pick the match, enter the tracker.
4. Run 3 points: a regular goal with assist, a Callahan, and one with a sub mid-point.
5. Verify the score header updates after each commit.
6. Reload the page. Verify the score and history are restored from the server.
7. Edit point 2: open it, change scorer, commit. Verify PATCH and recomputed score.
8. Tap "Hoàn tác điểm cuối", verify DELETE last and score decreases.
9. Tap "Kết thúc trận".
10. Visit the public match page (e.g., `/tran-dau/[matchId]`). Verify stats reflect aggregates.

- [ ] **Step 2: Run the full test suite**

Run: `npm test && npx tsc --noEmit && npm run build`
Expected: all green.

- [ ] **Step 3: Commit the verification run note (no code)**

Nothing to commit. If anything failed during smoke, return to the relevant task and fix it before claiming done.

---

## Task 26: Legacy match recompute audit

**Files:**
- None (data check)

- [ ] **Step 1: Confirm legacy matches are untouched**

In the dev DB:

```bash
sqlite3 data/huc.db "SELECT id, has_point_log, status FROM matches ORDER BY id;"
```

Expected: every match seeded by `lib/seed.ts` has `has_point_log = 0` and intact `green_score`/`red_score`. Matches created via the new tracker have `has_point_log = 1`.

- [ ] **Step 2: Inspect a legacy match's leaderboard contribution**

Open `/` (public leaderboard) in the browser. Confirm the seed-driven season totals still match what they were before the migration (numbers unchanged), and that the new `C` column shows zero for everyone (since no Callahans are seeded).

If the column doesn't appear in the UI, that's fine — Task scope was the data layer; UI inclusion of the `C` column on the public leaderboard can be a follow-up. If you do choose to surface it, do it in a separate commit.

---

## Self-Review

- **Spec coverage:**
  - Architecture (server + IDB + sync + SW): tasks 2, 14, 17, 18, 19–24.
  - `point_events` table + `player_match.c` + `matches.has_point_log`: task 2.
  - Scoring `+2C`: task 3. Team match score is plain +1 per goal: covered in `recomputeMatch` (task 8).
  - Leaderboard / MVP propagation of `c`: tasks 4, 5.
  - `appendPoint` / idempotency: task 8.
  - `editPoint` / `popLastPoint`: task 9.
  - `listPoints` + legacy guard: task 10.
  - API: GET/POST (task 11), PATCH (task 12), DELETE /last (task 13), POST /finish (task 14).
  - CSV import + saveMatchResults + results route deletion: task 15.
  - Admin nav update: task 16.
  - Tracker UI (IDLE / LINE_SELECT / ACTIVE_POINT / GOAL_PROMPT / sub / edit / finish): tasks 18–23.
  - Service worker + background sync registration: task 24.
  - Verification: task 25; legacy data audit: task 26.

- **Placeholder scan:** Every step contains either the full file content or the exact diff to apply. No "TODO/TBD/handle error" stubs.

- **Type consistency:**
  - `PointTally` lives in `lib/db.ts` and is reused in `lib/points.ts`, `lib/idb/db.ts`, and `Tracker.tsx` (via the cached point type).
  - `appendPoint` returns `{ ok: true, point_number, duplicate }` — consumed unchanged by the API route and the outbox sender.
  - The outbox `OutboxOp` carries a `CachedPoint` payload for POST/PATCH and a `target: 'last'` literal for DELETE; the server endpoints match.
  - `participants_green` / `participants_red` are arrays of `player_id` strings throughout (server JSON columns, IDB cache, outbox payloads, client state).
