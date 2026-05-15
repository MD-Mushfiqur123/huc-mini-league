# Data Model Migration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace matchday-level stat schema with per-match shape (hat reshuffle support), add gender + King/Queen, add match overview UI, drop player.status, rename `t` → `ta`.

**Architecture:** New tables `matches` (child of matchdays) + `player_match` (renamed from `player_stats`, FK → matches). MVP computed on read, not stored. Two new admin surfaces: per-matchday roster editor and per-match results entry. One new public surface: match overview page.

**Tech Stack:** Next.js 16 (App Router, Turbopack), SQLite via `better-sqlite3`, TypeScript, vitest for unit tests.

**Spec:** `docs/superpowers/specs/2026-05-15-data-model-design.md`

---

## File Map

**Modified:**
- `lib/db.ts` — schema rewrite, helpers rewritten
- `lib/scoring.ts` — `t` → `ta`, add tiebreaker comparator
- `lib/seed.ts` — gender, matches, ta, status removed
- `app/page.tsx` — King/Queen panel
- `app/dia-thu/[id]/page.tsx` — per-match log
- `app/tran-dau/page.tsx` — group matches under matchdays
- `app/admin/lich-tran/page.tsx` — show match count per matchday
- `app/admin/lich-tran/them/page.tsx` — no schema change, copy edits only
- `app/admin/ket-qua/page.tsx` — pick match (not matchday)
- `app/admin/ket-qua/UploadForm.tsx` — match selector + ta column
- `app/admin/dia-thu/them/page.tsx` — gender selector
- `app/api/matchdays/route.ts` — auto-create 2 matches
- `app/api/players/route.ts` — gender, drop status
- `app/api/upload/parse/route.ts` — `match_id` + `ta`
- `app/api/upload/save/route.ts` — per-match save
- `components/Leaderboard.tsx` — `t` → `ta`, gender tiebreaker
- `components/MatchdayCard.tsx` — render matches list, MVP derived
- `components/PlayerProfile.tsx` — per-match log shape, `ta`
- `package.json` — vitest deps + script

**Created:**
- `lib/mvp.ts` — MVP derivation helper
- `lib/leaderboard.ts` — leaderboard sort/tiebreaker
- `components/MatchOverview.tsx` — per-match view (both teams' rosters)
- `app/tran-dau/[matchId]/page.tsx` — match overview page
- `app/admin/lich-tran/[matchdayId]/sua/page.tsx` — roster editor
- `app/admin/lich-tran/[matchdayId]/sua/RosterEditor.tsx` — client component
- `app/admin/ket-qua/MatchPicker.tsx` — split out of UploadForm
- `app/api/matches/[id]/roster/route.ts` — POST set roster
- `app/api/matches/[id]/results/route.ts` — POST save results
- `vitest.config.ts`
- `lib/__tests__/scoring.test.ts`
- `lib/__tests__/leaderboard.test.ts`
- `lib/__tests__/mvp.test.ts`

**Deleted:**
- `data/huc.db` (wiped before first run)

---

## Task 1: Set up vitest + write scoring tests (failing)

**Files:**
- Modify: `package.json`
- Create: `vitest.config.ts`
- Create: `lib/__tests__/scoring.test.ts`

- [ ] **Step 1: Install vitest**

```bash
npm install -D vitest @vitest/coverage-v8
```

- [ ] **Step 2: Add test script to package.json**

Update `scripts` block:

```json
"scripts": {
  "dev": "next dev",
  "build": "next build",
  "start": "next start",
  "lint": "eslint",
  "test": "vitest run",
  "test:watch": "vitest"
}
```

- [ ] **Step 3: Create vitest.config.ts**

```ts
import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  test: {
    globals: false,
    environment: 'node',
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
    },
  },
});
```

- [ ] **Step 4: Write failing scoring tests**

Create `lib/__tests__/scoring.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { computeScore, computeMatchScore, formatScore } from '../scoring';

describe('computeScore (season totals)', () => {
  it('applies formula: pd/2 + g + a + b - (ta+d)/2 - stl', () => {
    expect(computeScore({ pd: 10, g: 5, a: 3, b: 2, ta: 4, d: 2, stl: 1 })).toBe(11);
    // 10/2 + 5 + 3 + 2 - (4+2)/2 - 1 = 5 + 10 - 3 - 1 = 11
  });

  it('returns zero for empty stats', () => {
    expect(computeScore({ pd: 0, g: 0, a: 0, b: 0, ta: 0, d: 0, stl: 0 })).toBe(0);
  });

  it('handles negative pd', () => {
    expect(computeScore({ pd: -8, g: 2, a: 1, b: 0, ta: 2, d: 0, stl: 0 })).toBe(-2);
    // -8/2 + 2 + 1 + 0 - 1 - 0 = -4 + 3 - 1 = -2
  });

  it('produces fractional scores when ta+d is odd', () => {
    expect(computeScore({ pd: 4, g: 1, a: 0, b: 0, ta: 1, d: 0, stl: 0 })).toBe(2.5);
    // 4/2 + 1 - 0.5 = 2.5
  });
});

describe('computeMatchScore', () => {
  it('uses team_score - opp_score for pd', () => {
    expect(computeMatchScore({
      team_score: 13, opp_score: 5,
      g: 3, a: 2, b: 1, ta: 2, d: 0, stl: 0,
    })).toBe(10);
    // (13-5)/2 + 3 + 2 + 1 - 1 - 0 = 4 + 6 - 1 = 9... wait recompute
    // (13-5)/2 = 4; +3+2+1 = +6; -(2+0)/2 = -1; -0 = 0; total = 4+6-1 = 9
  });

  it('handles loss (negative pd)', () => {
    expect(computeMatchScore({
      team_score: 5, opp_score: 13,
      g: 2, a: 1, b: 0, ta: 1, d: 0, stl: 0,
    })).toBe(-1.5);
    // (5-13)/2 + 2 + 1 - 0.5 - 0 = -4 + 3 - 0.5 = -1.5
  });

  it('returns zero score with zero stats and tied score', () => {
    expect(computeMatchScore({
      team_score: 8, opp_score: 8,
      g: 0, a: 0, b: 0, ta: 0, d: 0, stl: 0,
    })).toBe(0);
  });
});

describe('formatScore', () => {
  it('returns integer string for whole numbers', () => {
    expect(formatScore(7)).toBe('7');
  });
  it('returns one-decimal string for fractions', () => {
    expect(formatScore(2.5)).toBe('2.5');
  });
});
```

Note: in the first `computeMatchScore` test, recompute by hand: `(13-5)/2 + 3 + 2 + 1 - (2+0)/2 - 0 = 4 + 6 - 1 = 9`. Update `.toBe(10)` to `.toBe(9)` before running.

Final corrected test block for that assertion:

```ts
  it('uses team_score - opp_score for pd', () => {
    expect(computeMatchScore({
      team_score: 13, opp_score: 5,
      g: 3, a: 2, b: 1, ta: 2, d: 0, stl: 0,
    })).toBe(9);
  });
```

- [ ] **Step 5: Run tests, verify they fail**

```bash
npm test
```

Expected: tests fail because `computeMatchScore` doesn't exist yet (current export is `computeGameScore`), and `StatRow` uses `t` not `ta`.

- [ ] **Step 6: Commit**

```bash
git add package.json package-lock.json vitest.config.ts lib/__tests__/scoring.test.ts
git -c commit.gpgsign=false commit -m "test: vitest setup and failing scoring tests"
```

---

## Task 2: Rewrite `lib/scoring.ts` with `ta` and matchScore

**Files:**
- Modify: `lib/scoring.ts`

- [ ] **Step 1: Replace `lib/scoring.ts` contents**

```ts
export type StatRow = { g: number; a: number; b: number; ta: number; d: number; stl: number; pd: number };
export type MatchStatRow = { g: number; a: number; b: number; ta: number; d: number; stl: number; team_score: number; opp_score: number };

export function computeScore(s: StatRow): number {
  return s.pd / 2 + s.g + s.a + s.b - (s.ta + s.d) / 2 - s.stl;
}

export function computeMatchScore(s: MatchStatRow): number {
  return (s.team_score - s.opp_score) / 2 + s.g + s.a + s.b - (s.ta + s.d) / 2 - s.stl;
}

export function formatScore(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

export const SCORE_FORMULA = '(PD ÷ 2) + G + A + B − (TA + D) ÷ 2 − STL';
```

- [ ] **Step 2: Run tests, verify they pass**

```bash
npm test
```

Expected: all scoring tests pass.

- [ ] **Step 3: Commit**

```bash
git add lib/scoring.ts
git -c commit.gpgsign=false commit -m "refactor(scoring): rename t→ta, add computeMatchScore"
```

---

## Task 3: Write leaderboard tiebreaker tests (failing)

**Files:**
- Create: `lib/__tests__/leaderboard.test.ts`

- [ ] **Step 1: Write failing test**

```ts
import { describe, it, expect } from 'vitest';
import { sortLeaderboard, type LeaderboardEntry } from '../leaderboard';

function row(over: Partial<LeaderboardEntry>): LeaderboardEntry {
  return {
    player_id: 'x',
    name: 'X',
    gender: 'male',
    role: 'HANDLER',
    number: null,
    matches_played: 0,
    pp: 0, g: 0, a: 0, b: 0, ta: 0, d: 0, stl: 0,
    pd: 0, apps_green: 0, apps_red: 0,
    ...over,
  };
}

describe('sortLeaderboard', () => {
  it('sorts by computed score desc', () => {
    const sorted = sortLeaderboard([
      row({ player_id: 'low',  pd: 0, g: 1 }),
      row({ player_id: 'high', pd: 10, g: 5 }),
    ]);
    expect(sorted.map(r => r.player_id)).toEqual(['high', 'low']);
  });

  it('tied score breaks on pp desc', () => {
    const sorted = sortLeaderboard([
      row({ player_id: 'low_pp',  pd: 4, g: 2, pp: 5 }),
      row({ player_id: 'high_pp', pd: 4, g: 2, pp: 20 }),
    ]);
    expect(sorted[0].player_id).toBe('high_pp');
  });

  it('tied score+pp breaks on goals desc', () => {
    const sorted = sortLeaderboard([
      row({ player_id: 'low_g',  pd: 0, g: 1, a: 3, pp: 5 }),
      row({ player_id: 'high_g', pd: 0, g: 3, a: 1, pp: 5 }),
    ]);
    expect(sorted[0].player_id).toBe('high_g');
  });

  it('tied through goals breaks on assists desc, then blocks desc', () => {
    const sorted = sortLeaderboard([
      row({ player_id: 'b_winner', g: 2, a: 2, b: 5, pp: 5 }),
      row({ player_id: 'b_loser',  g: 2, a: 2, b: 1, pp: 5 }),
    ]);
    expect(sorted[0].player_id).toBe('b_winner');
  });

  it('tied through blocks: female ranks above male', () => {
    const sorted = sortLeaderboard([
      row({ player_id: 'm', gender: 'male' }),
      row({ player_id: 'f', gender: 'female' }),
    ]);
    expect(sorted[0].player_id).toBe('f');
  });

  it('attaches score field on each entry', () => {
    const sorted = sortLeaderboard([row({ pd: 10, g: 3 })]);
    expect(sorted[0].score).toBe(8);
    // 10/2 + 3 = 8
  });
});
```

- [ ] **Step 2: Run test, verify it fails**

```bash
npm test -- leaderboard
```

Expected: module `../leaderboard` not found.

- [ ] **Step 3: Commit (failing test)**

```bash
git add lib/__tests__/leaderboard.test.ts
git -c commit.gpgsign=false commit -m "test: leaderboard tiebreaker spec (failing)"
```

---

## Task 4: Implement `lib/leaderboard.ts`

**Files:**
- Create: `lib/leaderboard.ts`

- [ ] **Step 1: Create file**

```ts
import { computeScore } from './scoring';

export type Gender = 'male' | 'female';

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
  pd: number;
  apps_green: number;
  apps_red: number;
  score?: number;
};

export type RankedEntry = LeaderboardEntry & { score: number; rank: number };

export function sortLeaderboard(entries: LeaderboardEntry[]): RankedEntry[] {
  const withScore = entries.map(e => ({ ...e, score: computeScore(e) }));
  withScore.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.pp    !== a.pp)    return b.pp    - a.pp;
    if (b.g     !== a.g)     return b.g     - a.g;
    if (b.a     !== a.a)     return b.a     - a.a;
    if (b.b     !== a.b)     return b.b     - a.b;
    return genderRank(a.gender) - genderRank(b.gender);
  });
  return withScore.map((e, i) => ({ ...e, rank: i + 1 }));
}

function genderRank(g: Gender): number {
  return g === 'female' ? 0 : 1;
}
```

- [ ] **Step 2: Run tests, verify they pass**

```bash
npm test
```

Expected: all leaderboard tests pass.

- [ ] **Step 3: Commit**

```bash
git add lib/leaderboard.ts
git -c commit.gpgsign=false commit -m "feat(leaderboard): sort with tiebreaker chain"
```

---

## Task 5: Write MVP derivation tests (failing)

**Files:**
- Create: `lib/__tests__/mvp.test.ts`

- [ ] **Step 1: Write failing test**

```ts
import { describe, it, expect } from 'vitest';
import { deriveMatchMvp, type MatchPlayerRow } from '../mvp';

function row(over: Partial<MatchPlayerRow>): MatchPlayerRow {
  return {
    player_id: 'x',
    gender: 'male',
    team: 'green',
    g: 0, a: 0, b: 0, ta: 0, d: 0, stl: 0, pp: 0,
    ...over,
  };
}

describe('deriveMatchMvp', () => {
  it('picks player with highest match score across both teams', () => {
    const mvp = deriveMatchMvp(
      [
        row({ player_id: 'green_top', team: 'green', g: 5, a: 3 }),
        row({ player_id: 'red_low',   team: 'red',   g: 1, a: 0 }),
      ],
      13, 5,
    );
    expect(mvp?.player_id).toBe('green_top');
  });

  it('tiebreaks by pp desc, then g, then a, then b, then female-first', () => {
    const mvp = deriveMatchMvp(
      [
        row({ player_id: 'm', team: 'green', g: 2, a: 1, pp: 10, gender: 'male' }),
        row({ player_id: 'f', team: 'green', g: 2, a: 1, pp: 10, gender: 'female' }),
      ],
      13, 5,
    );
    expect(mvp?.player_id).toBe('f');
  });

  it('returns null for empty input', () => {
    expect(deriveMatchMvp([], 0, 0)).toBeNull();
  });

  it('handles loss correctly (mvp may be on losing team)', () => {
    const mvp = deriveMatchMvp(
      [
        row({ player_id: 'losing_star', team: 'green', g: 8, a: 4 }),
        row({ player_id: 'winning_avg', team: 'red',   g: 2, a: 1 }),
      ],
      5, 13,
    );
    // green: (5-13)/2 + 8 + 4 = -4 + 12 = 8
    // red:   (13-5)/2 + 2 + 1 =  4 + 3  = 7
    expect(mvp?.player_id).toBe('losing_star');
  });
});
```

- [ ] **Step 2: Run test, verify it fails**

```bash
npm test -- mvp
```

Expected: module `../mvp` not found.

- [ ] **Step 3: Commit (failing test)**

```bash
git add lib/__tests__/mvp.test.ts
git -c commit.gpgsign=false commit -m "test: MVP derivation spec (failing)"
```

---

## Task 6: Implement `lib/mvp.ts`

**Files:**
- Create: `lib/mvp.ts`

- [ ] **Step 1: Create file**

```ts
import { computeMatchScore } from './scoring';
import type { Gender } from './leaderboard';

export type MatchPlayerRow = {
  player_id: string;
  gender: Gender;
  team: 'green' | 'red';
  g: number; a: number; b: number; ta: number; d: number; stl: number; pp: number;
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
      g: r.g, a: r.a, b: r.b, ta: r.ta, d: r.d, stl: r.stl,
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

- [ ] **Step 2: Run tests**

```bash
npm test
```

Expected: all MVP tests pass.

- [ ] **Step 3: Commit**

```bash
git add lib/mvp.ts
git -c commit.gpgsign=false commit -m "feat(mvp): derive match MVP from stats"
```

---

## Task 7: Wipe DB + rewrite `lib/db.ts` schema and helpers

**Files:**
- Modify: `lib/db.ts`
- Delete: `data/huc.db` (will be regenerated)

- [ ] **Step 1: Delete existing DB file**

```bash
rm -rf data/
```

- [ ] **Step 2: Replace `lib/db.ts` contents**

```ts
import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';
import { deriveMatchMvp, type MatchPlayerRow } from './mvp';
import type { Gender, LeaderboardEntry } from './leaderboard';

const DB_PATH = path.join(process.cwd(), 'data', 'huc.db');

let _db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (_db) return _db;
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  _db = new Database(DB_PATH);
  _db.pragma('journal_mode = WAL');
  _db.pragma('foreign_keys = ON');
  initSchema(_db);
  return _db;
}

function initSchema(db: Database.Database) {
  db.exec(`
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

    CREATE TABLE IF NOT EXISTS players (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      gender TEXT NOT NULL CHECK(gender IN ('male','female')),
      role TEXT NOT NULL DEFAULT 'HANDLER',
      number INTEGER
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

    CREATE INDEX IF NOT EXISTS idx_player_match_player ON player_match(player_id);
    CREATE INDEX IF NOT EXISTS idx_player_match_match  ON player_match(match_id);
    CREATE INDEX IF NOT EXISTS idx_matches_matchday    ON matches(matchday_id);
    CREATE INDEX IF NOT EXISTS idx_matchdays_season    ON matchdays(season_id);
  `);
}

// ── Season ──────────────────────────────────────────────────
export type Season = {
  id: number;
  number: number;
  total_rounds: number;
  started_at: string | null;
  ended_at: string | null;
  is_active: number;
  king_player_id: string | null;
  queen_player_id: string | null;
};

export function getActiveSeason(): Season | null {
  return getDb().prepare('SELECT * FROM seasons WHERE is_active = 1 ORDER BY number DESC LIMIT 1').get() as Season | null;
}

export function getAllSeasons(): Season[] {
  return getDb().prepare('SELECT * FROM seasons ORDER BY number DESC').all() as Season[];
}

export function createSeason(number: number, totalRounds: number): Season {
  const db = getDb();
  db.prepare('UPDATE seasons SET is_active = 0').run();
  const result = db.prepare(
    `INSERT INTO seasons (number, total_rounds, started_at, is_active)
     VALUES (?, ?, date('now'), 1)`
  ).run(number, totalRounds);
  return db.prepare('SELECT * FROM seasons WHERE id = ?').get(result.lastInsertRowid) as Season;
}

export function archiveSeason(seasonId: number, kingId: string | null, queenId: string | null): void {
  getDb().prepare(
    `UPDATE seasons SET is_active = 0, ended_at = date('now'),
       king_player_id = ?, queen_player_id = ? WHERE id = ?`
  ).run(kingId, queenId, seasonId);
}

// ── Players ──────────────────────────────────────────────────
export type Player = {
  id: string;
  name: string;
  gender: Gender;
  role: string;
  number: number | null;
};

export function getAllPlayers(): Player[] {
  return getDb().prepare('SELECT * FROM players ORDER BY name').all() as Player[];
}

export function getPlayer(id: string): Player | null {
  return getDb().prepare('SELECT * FROM players WHERE id = ?').get(id) as Player | null;
}

export function upsertPlayer(p: Omit<Player, 'id'> & { id?: string }): Player {
  const db = getDb();
  const id = p.id || slugifyName(p.name);
  db.prepare(`
    INSERT INTO players (id, name, gender, role, number)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET name=excluded.name, gender=excluded.gender, role=excluded.role, number=excluded.number
  `).run(id, p.name, p.gender, p.role, p.number ?? null);
  return db.prepare('SELECT * FROM players WHERE id = ?').get(id) as Player;
}

export function findPlayerByName(name: string): Player | null {
  return getDb().prepare('SELECT * FROM players WHERE name = ?').get(name) as Player | null;
}

function slugifyName(name: string): string {
  return name.toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '');
}

// ── Matchdays ───────────────────────────────────────────────
export type Matchday = {
  id: number;
  season_id: number;
  round_number: number;
  date: string;
  time: string;
  venue: string;
  notes: string | null;
  status: 'upcoming' | 'completed' | 'postponed' | 'cancelled';
};

export function getMatchdays(seasonId: number): Matchday[] {
  return getDb().prepare('SELECT * FROM matchdays WHERE season_id = ? ORDER BY round_number DESC').all(seasonId) as Matchday[];
}

export function getMatchday(id: number): Matchday | null {
  return getDb().prepare('SELECT * FROM matchdays WHERE id = ?').get(id) as Matchday | null;
}

export function createMatchdayWithMatches(
  data: Omit<Matchday, 'id' | 'status'>,
  matchCount = 2,
): { matchday: Matchday; matches: Match[] } {
  const db = getDb();
  return db.transaction(() => {
    const result = db.prepare(`
      INSERT INTO matchdays (season_id, round_number, date, time, venue, notes, status)
      VALUES (?, ?, ?, ?, ?, ?, 'upcoming')
    `).run(data.season_id, data.round_number, data.date, data.time, data.venue, data.notes ?? null);

    const matchday = db.prepare('SELECT * FROM matchdays WHERE id = ?').get(result.lastInsertRowid) as Matchday;

    const insertMatch = db.prepare(`
      INSERT INTO matches (matchday_id, match_number, status) VALUES (?, ?, 'upcoming')
    `);
    const matches: Match[] = [];
    for (let i = 1; i <= matchCount; i++) {
      const r = insertMatch.run(matchday.id, i);
      matches.push(db.prepare('SELECT * FROM matches WHERE id = ?').get(r.lastInsertRowid) as Match);
    }
    return { matchday, matches };
  })();
}

export function updateMatchdayStatus(id: number, status: Matchday['status']): void {
  const db = getDb();
  db.prepare('UPDATE matchdays SET status = ? WHERE id = ?').run(status, id);
  if (status === 'cancelled') {
    db.prepare(`UPDATE matches SET status = 'cancelled' WHERE matchday_id = ?`).run(id);
  }
}

// ── Matches ─────────────────────────────────────────────────
export type Match = {
  id: number;
  matchday_id: number;
  match_number: number;
  green_score: number | null;
  red_score: number | null;
  status: 'upcoming' | 'completed' | 'cancelled';
};

export function getMatch(id: number): Match | null {
  return getDb().prepare('SELECT * FROM matches WHERE id = ?').get(id) as Match | null;
}

export function getMatchesForMatchday(matchdayId: number): Match[] {
  return getDb().prepare('SELECT * FROM matches WHERE matchday_id = ? ORDER BY match_number').all(matchdayId) as Match[];
}

export function getMatchesForSeason(seasonId: number): (Match & { round_number: number; date: string })[] {
  return getDb().prepare(`
    SELECT m.*, md.round_number, md.date
    FROM matches m
    JOIN matchdays md ON md.id = m.matchday_id
    WHERE md.season_id = ?
    ORDER BY md.round_number DESC, m.match_number
  `).all(seasonId) as (Match & { round_number: number; date: string })[];
}

export function updateMatchStatus(id: number, status: Match['status']): void {
  getDb().prepare('UPDATE matches SET status = ? WHERE id = ?').run(status, id);
}

// ── Roster & stats ───────────────────────────────────────────
export type PlayerMatch = {
  id: number;
  match_id: number;
  player_id: string;
  team: 'green' | 'red';
  g: number; a: number; b: number; ta: number; d: number; stl: number; pp: number;
};

export function getRoster(matchId: number): (PlayerMatch & { name: string; gender: Gender; role: string; number: number | null })[] {
  return getDb().prepare(`
    SELECT pm.*, p.name, p.gender, p.role, p.number
    FROM player_match pm
    JOIN players p ON p.id = pm.player_id
    WHERE pm.match_id = ?
    ORDER BY pm.team, p.name
  `).all(matchId) as (PlayerMatch & { name: string; gender: Gender; role: string; number: number | null })[];
}

export function setRoster(matchId: number, rows: { player_id: string; team: 'green' | 'red' }[]): void {
  const db = getDb();
  db.transaction(() => {
    db.prepare('DELETE FROM player_match WHERE match_id = ?').run(matchId);
    const insert = db.prepare(
      `INSERT INTO player_match (match_id, player_id, team) VALUES (?, ?, ?)`
    );
    for (const r of rows) insert.run(matchId, r.player_id, r.team);
  })();
}

export function saveMatchResults(
  matchId: number,
  greenScore: number,
  redScore: number,
  rows: { player_id: string; team: 'green' | 'red'; g: number; a: number; b: number; ta: number; d: number; stl: number; pp: number }[],
): void {
  const db = getDb();
  db.transaction(() => {
    db.prepare(`UPDATE matches SET green_score = ?, red_score = ?, status = 'completed' WHERE id = ?`)
      .run(greenScore, redScore, matchId);
    db.prepare('DELETE FROM player_match WHERE match_id = ?').run(matchId);
    const insert = db.prepare(`
      INSERT INTO player_match (match_id, player_id, team, g, a, b, ta, d, stl, pp)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const r of rows) {
      insert.run(matchId, r.player_id, r.team, r.g, r.a, r.b, r.ta, r.d, r.stl, r.pp);
    }
  })();
}

// ── Leaderboard ─────────────────────────────────────────────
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

export function getMatchMvp(matchId: number): string | null {
  const match = getMatch(matchId);
  if (!match || match.status !== 'completed' || match.green_score === null || match.red_score === null) return null;
  const roster = getRoster(matchId);
  const mvp = deriveMatchMvp(
    roster.map(r => ({
      player_id: r.player_id, gender: r.gender, team: r.team,
      g: r.g, a: r.a, b: r.b, ta: r.ta, d: r.d, stl: r.stl, pp: r.pp,
    })) as MatchPlayerRow[],
    match.green_score, match.red_score,
  );
  return mvp?.player_id ?? null;
}
```

- [ ] **Step 3: Verify type-check passes**

```bash
npx tsc --noEmit
```

Expected: no errors in `lib/db.ts`. Errors elsewhere are expected — they get fixed in later tasks.

- [ ] **Step 4: Commit**

```bash
git add lib/db.ts
git -c commit.gpgsign=false commit -m "feat(db): new schema with matches and player_match tables"
```

---

## Task 8: Rewrite `lib/seed.ts` for new shape

**Files:**
- Modify: `lib/seed.ts`

- [ ] **Step 1: Replace contents**

```ts
import { getDb, createSeason, upsertPlayer, createMatchdayWithMatches, saveMatchResults } from './db';

type SeedStat = { player: string; team: 'green' | 'red'; g: number; a: number; b: number; ta: number; d: number; stl: number; pp: number };

export function seedIfEmpty() {
  const db = getDb();
  const count = (db.prepare('SELECT COUNT(*) as c FROM players').get() as { c: number }).c;
  if (count > 0) return;

  const season = createSeason(1, 8);

  const players = [
    { name: 'Quang Nguyễn Trân', gender: 'male'   as const, role: 'HANDLER', number: 11 },
    { name: 'Linh Phạm',         gender: 'female' as const, role: 'CUTTER',  number: 7  },
    { name: 'Minh Đặng',         gender: 'male'   as const, role: 'CUTTER',  number: 9  },
    { name: 'An Hoàng',          gender: 'male'   as const, role: 'HANDLER', number: 3  },
    { name: 'Hiếu Vũ',           gender: 'male'   as const, role: 'HANDLER', number: 22 },
    { name: 'Thảo Lê',           gender: 'female' as const, role: 'CUTTER',  number: 14 },
    { name: 'Đức Trần',          gender: 'male'   as const, role: 'HANDLER', number: 4  },
    { name: 'Mai Bùi',           gender: 'female' as const, role: 'CUTTER',  number: 8  },
    { name: 'Tuấn Lý',           gender: 'male'   as const, role: 'HANDLER', number: 17 },
    { name: 'Hương Phan',        gender: 'female' as const, role: 'CUTTER',  number: 6  },
  ];

  const playerRecords = players.map(p => upsertPlayer(p));
  const idByName = new Map(playerRecords.map(p => [p.name, p.id]));
  const pid = (name: string) => idByName.get(name)!;

  function buildStats(rows: SeedStat[]) {
    return rows.map(r => ({
      player_id: pid(r.player),
      team: r.team, g: r.g, a: r.a, b: r.b, ta: r.ta, d: r.d, stl: r.stl, pp: r.pp,
    }));
  }

  // Round 1: two matches per matchday
  const r1 = createMatchdayWithMatches(
    { season_id: season.id, round_number: 1, date: 'T7, 28/10', time: '17:00', venue: 'Sân Hồ Tây', notes: null },
    2,
  );
  saveMatchResults(r1.matches[0].id, 13, 5, buildStats([
    { player: 'Quang Nguyễn Trân', team: 'green', g: 4, a: 2, b: 1, ta: 1, d: 1, stl: 0, pp: 8 },
    { player: 'Linh Phạm',         team: 'green', g: 2, a: 3, b: 0, ta: 1, d: 1, stl: 0, pp: 7 },
    { player: 'Minh Đặng',         team: 'green', g: 2, a: 1, b: 1, ta: 1, d: 0, stl: 0, pp: 7 },
    { player: 'Đức Trần',          team: 'green', g: 0, a: 1, b: 1, ta: 0, d: 1, stl: 0, pp: 7 },
    { player: 'Tuấn Lý',           team: 'green', g: 1, a: 1, b: 0, ta: 1, d: 0, stl: 1, pp: 6 },
    { player: 'An Hoàng',          team: 'red',   g: 1, a: 1, b: 0, ta: 1, d: 1, stl: 1, pp: 7 },
    { player: 'Hiếu Vũ',           team: 'red',   g: 1, a: 2, b: 1, ta: 1, d: 1, stl: 0, pp: 7 },
    { player: 'Thảo Lê',           team: 'red',   g: 1, a: 1, b: 1, ta: 1, d: 1, stl: 0, pp: 6 },
    { player: 'Mai Bùi',           team: 'red',   g: 1, a: 1, b: 1, ta: 1, d: 1, stl: 0, pp: 6 },
    { player: 'Hương Phan',        team: 'red',   g: 0, a: 1, b: 0, ta: 1, d: 1, stl: 1, pp: 6 },
  ]));
  saveMatchResults(r1.matches[1].id, 13, 10, buildStats([
    { player: 'Quang Nguyễn Trân', team: 'red',   g: 3, a: 2, b: 1, ta: 1, d: 1, stl: 1, pp: 10 },
    { player: 'Linh Phạm',         team: 'red',   g: 2, a: 2, b: 1, ta: 1, d: 1, stl: 1, pp: 9 },
    { player: 'Hiếu Vũ',           team: 'green', g: 3, a: 2, b: 1, ta: 1, d: 1, stl: 0, pp: 9 },
    { player: 'An Hoàng',          team: 'green', g: 3, a: 2, b: 1, ta: 1, d: 1, stl: 1, pp: 10 },
    { player: 'Mai Bùi',           team: 'red',   g: 2, a: 1, b: 1, ta: 1, d: 1, stl: 0, pp: 8 },
    { player: 'Minh Đặng',         team: 'green', g: 3, a: 1, b: 1, ta: 1, d: 1, stl: 0, pp: 9 },
    { player: 'Thảo Lê',           team: 'green', g: 2, a: 2, b: 1, ta: 1, d: 1, stl: 1, pp: 8 },
    { player: 'Đức Trần',          team: 'red',   g: 1, a: 2, b: 0, ta: 1, d: 1, stl: 1, pp: 8 },
    { player: 'Tuấn Lý',           team: 'green', g: 2, a: 1, b: 1, ta: 1, d: 1, stl: 1, pp: 9 },
    { player: 'Hương Phan',        team: 'red',   g: 2, a: 1, b: 1, ta: 1, d: 1, stl: 1, pp: 8 },
  ]));

  // Round 2: two matches
  const r2 = createMatchdayWithMatches(
    { season_id: season.id, round_number: 2, date: 'T7, 04/11', time: '17:00', venue: 'Sân Hồ Tây', notes: null },
    2,
  );
  saveMatchResults(r2.matches[0].id, 13, 8, buildStats([
    { player: 'Linh Phạm',         team: 'green', g: 4, a: 3, b: 1, ta: 1, d: 1, stl: 1, pp: 9 },
    { player: 'An Hoàng',          team: 'green', g: 3, a: 2, b: 0, ta: 1, d: 1, stl: 1, pp: 9 },
    { player: 'Mai Bùi',           team: 'green', g: 2, a: 2, b: 1, ta: 1, d: 1, stl: 0, pp: 8 },
    { player: 'Hương Phan',        team: 'green', g: 2, a: 2, b: 1, ta: 1, d: 1, stl: 0, pp: 8 },
    { player: 'Quang Nguyễn Trân', team: 'green', g: 2, a: 2, b: 1, ta: 1, d: 1, stl: 0, pp: 9 },
    { player: 'Minh Đặng',         team: 'red',   g: 2, a: 2, b: 1, ta: 1, d: 1, stl: 1, pp: 8 },
    { player: 'Hiếu Vũ',           team: 'red',   g: 2, a: 2, b: 1, ta: 1, d: 1, stl: 0, pp: 8 },
    { player: 'Thảo Lê',           team: 'red',   g: 2, a: 1, b: 1, ta: 1, d: 1, stl: 1, pp: 7 },
    { player: 'Đức Trần',          team: 'red',   g: 1, a: 2, b: 0, ta: 1, d: 1, stl: 1, pp: 7 },
    { player: 'Tuấn Lý',           team: 'red',   g: 1, a: 1, b: 1, ta: 1, d: 1, stl: 1, pp: 7 },
  ]));
  saveMatchResults(r2.matches[1].id, 11, 13, buildStats([
    { player: 'Quang Nguyễn Trân', team: 'red',   g: 4, a: 3, b: 1, ta: 1, d: 0, stl: 0, pp: 10 },
    { player: 'Linh Phạm',         team: 'red',   g: 3, a: 3, b: 1, ta: 1, d: 1, stl: 1, pp: 9 },
    { player: 'Minh Đặng',         team: 'red',   g: 3, a: 2, b: 1, ta: 1, d: 1, stl: 0, pp: 9 },
    { player: 'An Hoàng',          team: 'red',   g: 2, a: 2, b: 0, ta: 1, d: 1, stl: 1, pp: 9 },
    { player: 'Hiếu Vũ',           team: 'red',   g: 1, a: 3, b: 1, ta: 1, d: 1, stl: 0, pp: 9 },
    { player: 'Mai Bùi',           team: 'green', g: 3, a: 2, b: 1, ta: 1, d: 1, stl: 0, pp: 8 },
    { player: 'Thảo Lê',           team: 'green', g: 3, a: 1, b: 1, ta: 1, d: 1, stl: 1, pp: 8 },
    { player: 'Hương Phan',        team: 'green', g: 2, a: 1, b: 1, ta: 1, d: 1, stl: 1, pp: 7 },
    { player: 'Đức Trần',          team: 'green', g: 2, a: 2, b: 0, ta: 1, d: 1, stl: 1, pp: 8 },
    { player: 'Tuấn Lý',           team: 'green', g: 1, a: 1, b: 0, ta: 1, d: 1, stl: 1, pp: 7 },
  ]));

  // Round 3: upcoming with empty matches
  createMatchdayWithMatches(
    { season_id: season.id, round_number: 3, date: 'T7, 11/11', time: '17:00', venue: 'Sân Hồ Tây', notes: null },
    2,
  );
}
```

- [ ] **Step 2: Type-check**

```bash
npx tsc --noEmit lib/seed.ts
```

Expected: no errors in `lib/seed.ts`.

- [ ] **Step 3: Commit**

```bash
git add lib/seed.ts
git -c commit.gpgsign=false commit -m "feat(seed): per-match seed data with gender"
```

---

## Task 9: Update `app/api/matchdays/route.ts` to auto-create matches

**Files:**
- Modify: `app/api/matchdays/route.ts`

- [ ] **Step 1: Replace contents**

```ts
import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { getActiveSeason, createMatchdayWithMatches } from '@/lib/db';

export async function POST(req: NextRequest) {
  if (!await getSession()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const season = getActiveSeason();
  if (!season) return NextResponse.json({ error: 'No active season' }, { status: 400 });

  const matchCount = Math.max(1, Number(body.match_count ?? 2));

  const result = createMatchdayWithMatches({
    season_id: season.id,
    round_number: Number(body.round_number),
    date: String(body.date),
    time: String(body.time ?? '17:00'),
    venue: String(body.venue ?? 'Sân Hồ Tây'),
    notes: body.notes ?? null,
  }, matchCount);

  return NextResponse.json(result);
}
```

- [ ] **Step 2: Type-check**

```bash
npx tsc --noEmit
```

Expected: no new errors in this file.

- [ ] **Step 3: Commit**

```bash
git add app/api/matchdays/route.ts
git -c commit.gpgsign=false commit -m "feat(api): matchday creation auto-spawns matches"
```

---

## Task 10: Add `app/api/matches/[id]/roster/route.ts`

**Files:**
- Create: `app/api/matches/[id]/roster/route.ts`

- [ ] **Step 1: Create file**

```ts
import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { getMatch, setRoster, getRoster } from '@/lib/db';

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!await getSession()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  const matchId = Number(id);
  const match = getMatch(matchId);
  if (!match) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json({ match, roster: getRoster(matchId) });
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!await getSession()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  const matchId = Number(id);
  const match = getMatch(matchId);
  if (!match) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  if (match.status === 'completed') return NextResponse.json({ error: 'Match completed — edit via results endpoint' }, { status: 400 });

  const body = await req.json();
  const rows = (body.rows as { player_id: string; team: string }[])
    .filter(r => r.team === 'green' || r.team === 'red')
    .map(r => ({ player_id: r.player_id, team: r.team as 'green' | 'red' }));

  setRoster(matchId, rows);
  return NextResponse.json({ ok: true });
}
```

- [ ] **Step 2: Commit**

```bash
git add app/api/matches/
git -c commit.gpgsign=false commit -m "feat(api): match roster GET/POST"
```

---

## Task 11: Add `app/api/matches/[id]/results/route.ts`

**Files:**
- Create: `app/api/matches/[id]/results/route.ts`

- [ ] **Step 1: Create file**

```ts
import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { getMatch, saveMatchResults } from '@/lib/db';

type StatRow = {
  player_id: string;
  team: 'green' | 'red';
  g: number; a: number; b: number; ta: number; d: number; stl: number; pp: number;
};

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!await getSession()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  const matchId = Number(id);
  const match = getMatch(matchId);
  if (!match) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const body = await req.json();
  const greenScore = Number(body.green_score);
  const redScore   = Number(body.red_score);
  if (!Number.isFinite(greenScore) || !Number.isFinite(redScore)) {
    return NextResponse.json({ error: 'Scores required' }, { status: 400 });
  }

  const rows = (body.rows as StatRow[]).map(r => ({
    player_id: r.player_id,
    team: r.team,
    g: Number(r.g) || 0,
    a: Number(r.a) || 0,
    b: Number(r.b) || 0,
    ta: Number(r.ta) || 0,
    d: Number(r.d) || 0,
    stl: Number(r.stl) || 0,
    pp: Number(r.pp) || 0,
  }));

  saveMatchResults(matchId, greenScore, redScore, rows);
  return NextResponse.json({ ok: true });
}
```

- [ ] **Step 2: Commit**

```bash
git add app/api/matches/[id]/results/route.ts
git -c commit.gpgsign=false commit -m "feat(api): match results POST"
```

---

## Task 12: Update `app/api/players/route.ts` for gender, drop status

**Files:**
- Modify: `app/api/players/route.ts`

- [ ] **Step 1: Replace contents**

```ts
import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { getAllPlayers, upsertPlayer } from '@/lib/db';

export async function GET() {
  return NextResponse.json(getAllPlayers());
}

export async function POST(req: NextRequest) {
  if (!await getSession()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await req.json();
  const gender = body.gender === 'female' ? 'female' : 'male';
  const player = upsertPlayer({
    id: body.id,
    name: String(body.name),
    gender,
    role: String(body.role ?? 'HANDLER'),
    number: body.number != null ? Number(body.number) : null,
  });
  return NextResponse.json(player);
}
```

- [ ] **Step 2: Commit**

```bash
git add app/api/players/route.ts
git -c commit.gpgsign=false commit -m "feat(api): players accept gender, drop status"
```

---

## Task 13: Rewrite `app/api/upload/parse/route.ts` for match-level CSV with `ta`

**Files:**
- Modify: `app/api/upload/parse/route.ts`

- [ ] **Step 1: Replace contents**

```ts
import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { getMatch } from '@/lib/db';

// CSV columns: name,team,g,a,b,ta,d,stl,pp
// team = green|red
export async function POST(req: NextRequest) {
  if (!await getSession()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { csv, match_id } = await req.json();
  const match = getMatch(Number(match_id));
  if (!match) return NextResponse.json({ error: 'Match not found' }, { status: 404 });

  const lines = String(csv).trim().split('\n').filter(Boolean);
  if (lines.length < 2) return NextResponse.json({ error: 'File trống' }, { status: 400 });

  const headers = lines[0].split(',').map(h => h.trim().toLowerCase().replace(/\r/, ''));
  const rows = lines.slice(1).map(line => {
    const vals = line.split(',').map(v => v.trim().replace(/\r/, '').replace(/"/g, ''));
    const obj: Record<string, string> = {};
    headers.forEach((h, i) => { obj[h] = vals[i] ?? ''; });
    return {
      name: obj['name'] || obj['họ tên'] || obj['hoten'] || '',
      team: (obj['team'] || 'green').toLowerCase().includes('red') ? 'red' : 'green',
      g:   parseInt(obj['g']   || '0') || 0,
      a:   parseInt(obj['a']   || '0') || 0,
      b:   parseInt(obj['b']   || '0') || 0,
      ta:  parseInt(obj['ta']  || obj['t'] || '0') || 0,
      d:   parseInt(obj['d']   || '0') || 0,
      stl: parseInt(obj['stl'] || '0') || 0,
      pp:  parseInt(obj['pp']  || '0') || 0,
    };
  });

  const greenScore = rows.filter(r => r.team === 'green').reduce((s, r) => s + r.g, 0);
  const redScore   = rows.filter(r => r.team === 'red').reduce((s, r) => s + r.g, 0);

  return NextResponse.json({
    match_id: Number(match_id),
    green_score: greenScore,
    red_score: redScore,
    rows,
  });
}
```

- [ ] **Step 2: Commit**

```bash
git add app/api/upload/parse/route.ts
git -c commit.gpgsign=false commit -m "feat(api): upload parse uses match_id and ta"
```

---

## Task 14: Rewrite `app/api/upload/save/route.ts` for per-match save

**Files:**
- Modify: `app/api/upload/save/route.ts`

- [ ] **Step 1: Replace contents**

```ts
import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { findPlayerByName, upsertPlayer, saveMatchResults } from '@/lib/db';

type CsvRow = { name: string; team: 'green' | 'red'; g: number; a: number; b: number; ta: number; d: number; stl: number; pp: number };

export async function POST(req: NextRequest) {
  if (!await getSession()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { match_id, green_score, red_score, rows } = await req.json();

  const resolved = (rows as CsvRow[]).map(r => {
    const existing = findPlayerByName(r.name);
    const player = existing ?? upsertPlayer({
      name: r.name, gender: 'male', role: 'HANDLER', number: null,
    });
    return {
      player_id: player.id,
      team: r.team,
      g: r.g, a: r.a, b: r.b, ta: r.ta, d: r.d, stl: r.stl, pp: r.pp,
    };
  });

  saveMatchResults(Number(match_id), Number(green_score), Number(red_score), resolved);
  return NextResponse.json({ ok: true });
}
```

Note: auto-created players default to `male`/`HANDLER`. Admin should review on player roster after upload. This is intentional — schema requires gender, but CSV may not carry it.

- [ ] **Step 2: Commit**

```bash
git add app/api/upload/save/route.ts
git -c commit.gpgsign=false commit -m "feat(api): upload save targets match, resolves players by name"
```

---

## Task 15: Update `components/Leaderboard.tsx` for `ta` and tiebreaker sort

**Files:**
- Modify: `components/Leaderboard.tsx`

- [ ] **Step 1: Replace contents**

```tsx
'use client';

import { useState } from 'react';
import Link from 'next/link';
import { RankChip, ScoreFormula } from './ui/tokens';
import { computeScore, formatScore } from '@/lib/scoring';
import { sortLeaderboard, type LeaderboardEntry, type RankedEntry } from '@/lib/leaderboard';

type LeaderboardRow = LeaderboardEntry & { lastRank?: number };

const COLS = [
  { key: 'matches_played', label: 'MP',  name: 'Matches Played', desc: 'Số trận đã ra sân cả mùa.' },
  { key: 'g',   label: 'G',   name: 'Goals',         desc: 'Số lần bắt đĩa trong end zone để ghi điểm.' },
  { key: 'a',   label: 'A',   name: 'Assists',       desc: 'Đường chuyền cuối cho đồng đội ghi goal.' },
  { key: 'b',   label: 'B',   name: 'Blocks',        desc: 'Chặn đứng đường chuyền của đối phương.' },
  { key: 'd',   label: 'D',   name: 'Drops',         desc: 'Để tuột đĩa khi bắt — pha tấn công bị mất.' },
  { key: 'ta',  label: 'TA',  name: 'Throwaways',    desc: 'Chuyền hỏng — đối phương lấy được đĩa.' },
  { key: 'stl', label: 'STL', name: 'Stalled',       desc: 'Bị đếm hết stall count khi đang cầm đĩa.' },
  { key: 'pp',  label: 'PP',  name: 'Points Played', desc: 'Tổng số points đĩa thủ có mặt trên sân cả mùa.' },
] as const;

type ColKey = (typeof COLS)[number]['key'] | 'score';

export default function Leaderboard({ rows, season }: { rows: LeaderboardRow[]; season: string }) {
  const [sortKey, setSortKey] = useState<ColKey>('score');

  const ranked: (RankedEntry & { lastRank?: number })[] = sortLeaderboard(rows).map((r, i) => {
    const orig = rows.find(o => o.player_id === r.player_id);
    return { ...r, lastRank: orig?.lastRank };
  });

  const sorted = sortKey === 'score'
    ? ranked
    : [...ranked].sort((a, b) => (b[sortKey as keyof RankedEntry] as number) - (a[sortKey as keyof RankedEntry] as number));

  const gridCols = '36px 44px minmax(0,1fr) 64px 40px 40px 40px 40px 40px 40px 40px 40px';

  return (
    <section style={{ background: '#fff', border: '1px solid var(--ink-200)', borderRadius: 14, boxShadow: '0 4px 0 var(--ink-900)', overflow: 'hidden' }}>
      <div style={{ padding: '18px 22px', borderBottom: '2px solid var(--ink-900)', background: 'var(--green-500)', display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16 }}>
        <div>
          <div style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 11, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--ink-900)' }}>{season} · HAT LEAGUE</div>
          <h1 style={{ margin: '4px 0 0 0', fontFamily: 'var(--font-display)', fontWeight: 900, fontStyle: 'italic', fontSize: 36, letterSpacing: '-0.025em', color: '#fff', lineHeight: 1 }}>
            Bảng xếp hạng<span style={{ color: 'var(--ink-900)' }}>.</span>
          </h1>
        </div>
        <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
          <span style={{ padding: '6px 12px', background: '#fff', border: '2px solid var(--ink-900)', borderRadius: 999, fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 11, letterSpacing: '0.08em', color: 'var(--ink-900)' }}>{rows.length} ĐĨA THỦ</span>
          <span style={{ padding: '6px 12px', background: 'var(--ink-900)', color: 'var(--yellow-500)', border: '2px solid var(--ink-900)', borderRadius: 999, fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 11, letterSpacing: '0.08em' }}>★ MVP RACE</span>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: gridCols, gap: 8, alignItems: 'center', padding: '12px 22px', background: 'var(--green-050)', borderBottom: '1px solid var(--ink-200)', fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 10, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--ink-500)' }}>
        <div>#</div>
        <div style={{ textAlign: 'center' }} title="Mức thay đổi so với vòng trước">±</div>
        <div>Đĩa thủ</div>
        <ScoreColHeader active={sortKey === 'score'} onClick={() => setSortKey('score')} />
        {COLS.map(c => (
          <ColHeader key={c.key} col={c} active={sortKey === c.key} onClick={() => setSortKey(c.key as ColKey)} />
        ))}
      </div>

      <div>
        {sorted.map((p, i) => {
          const rank = i + 1;
          const delta = p.lastRank !== undefined ? p.lastRank - rank : 0;
          return (
            <Link key={p.player_id} href={`/dia-thu/${p.player_id}`} style={{ textDecoration: 'none', color: 'inherit' }}>
              <div className="huc-row" style={{ display: 'grid', gridTemplateColumns: gridCols, gap: 8, alignItems: 'center', padding: '14px 22px', borderBottom: '1px solid var(--ink-100)', cursor: 'pointer', background: rank <= 3 ? 'var(--green-050)' : '#fff' }}>
                <div><RankChip rank={rank} /></div>
                <RankMovement delta={delta} showDelta={sortKey === 'score' && p.lastRank !== undefined} />
                <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
                  <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: 14, letterSpacing: '-0.01em', color: 'var(--ink-900)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</span>
                  <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: 10, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--ink-500)' }}>{p.role}</span>
                </div>
                <div style={{ textAlign: 'right', fontFamily: 'var(--font-num)', fontVariantNumeric: 'tabular-nums', fontWeight: 900, fontStyle: 'italic', fontSize: 22, lineHeight: 1, color: rank === 1 ? 'var(--green-700)' : 'var(--ink-900)' }}>{formatScore(p.score)}</div>
                {COLS.map(c => {
                  const v = (p as unknown as Record<string, number>)[c.key] ?? 0;
                  const active = sortKey === c.key;
                  return <div key={c.key} style={{ textAlign: 'right', fontFamily: 'var(--font-num)', fontVariantNumeric: 'tabular-nums', fontWeight: active ? 900 : 700, fontStyle: active ? 'italic' : 'normal', fontSize: active ? 17 : 15, color: active ? 'var(--green-700)' : 'var(--ink-700)' }}>{v}</div>;
                })}
              </div>
            </Link>
          );
        })}
      </div>

      <div style={{ padding: '14px 22px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontFamily: 'var(--font-sans)', fontWeight: 500, fontSize: 12, color: 'var(--ink-500)', background: 'var(--green-050)' }}>
        <span>Dữ liệu cập nhật sau mỗi trận</span>
        <span>Nhấn vào hàng → hồ sơ đĩa thủ</span>
      </div>
    </section>
  );
}

function RankMovement({ delta, showDelta }: { delta: number; showDelta: boolean }) {
  if (!showDelta || delta === 0) return <div style={{ display: 'flex', justifyContent: 'center', color: 'var(--ink-300)', fontFamily: 'var(--font-num)', fontWeight: 800, fontSize: 14 }}>—</div>;
  const climbed = delta > 0;
  const palette = climbed
    ? { bg: 'var(--green-100)', fg: 'var(--green-700)', border: 'var(--green-700)', icon: '▲' }
    : { bg: 'var(--red-100)',   fg: 'var(--red-600)',   border: 'var(--red-600)',   icon: '▼' };
  const title = climbed ? `Lên ${delta} hạng so với vòng trước` : `Tụt ${Math.abs(delta)} hạng so với vòng trước`;
  return (
    <div style={{ display: 'flex', justifyContent: 'center' }} title={title}>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, padding: '2px 6px', borderRadius: 4, background: palette.bg, color: palette.fg, border: `1px solid ${palette.border}`, fontFamily: 'var(--font-num)', fontWeight: 900, fontStyle: 'italic', fontSize: 12 }}>
        <span style={{ fontStyle: 'normal', fontSize: 10 }}>{palette.icon}</span>
        <span>{Math.abs(delta)}</span>
      </span>
    </div>
  );
}

function ScoreColHeader({ active, onClick }: { active: boolean; onClick: () => void }) {
  return (
    <div className="huc-tip" style={{ position: 'relative', display: 'flex', justifyContent: 'flex-end' }}>
      <button onClick={onClick} style={{ all: 'unset', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 5, padding: '3px 7px', borderRadius: 4, background: active ? 'var(--ink-900)' : 'transparent', color: active ? 'var(--yellow-500)' : 'var(--ink-900)', fontFamily: 'var(--font-sans)', fontWeight: 900, fontSize: 10, letterSpacing: '0.14em', border: active ? '1px solid var(--ink-900)' : '1px dashed var(--ink-500)' }}>
        ĐIỂM
        <svg width="10" height="10" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="8" cy="8" r="6.5"/><path d="M8 6.5v.5M8 9v3" strokeLinecap="round"/><circle cx="8" cy="5.2" r="0.8" fill="currentColor"/></svg>
        {active && <span style={{ fontSize: 9 }}>▼</span>}
      </button>
      <div className="huc-tip-content">
        <div style={{ position: 'absolute', top: -8, right: 20, width: 12, height: 12, background: '#fff', borderTop: '2px solid var(--ink-900)', borderLeft: '2px solid var(--ink-900)', transform: 'rotate(45deg)' }} />
        <ScoreFormula />
      </div>
    </div>
  );
}

function ColHeader({ col, active, onClick }: { col: (typeof COLS)[number]; active: boolean; onClick: () => void }) {
  return (
    <div className="huc-tip" style={{ position: 'relative', display: 'flex', justifyContent: 'flex-end' }}>
      <button onClick={onClick} style={{ all: 'unset', cursor: 'pointer', textAlign: 'right', color: active ? 'var(--yellow-500)' : 'var(--ink-500)', background: active ? 'var(--ink-900)' : 'transparent', padding: '3px 6px', borderRadius: 4, fontWeight: active ? 900 : 800, fontSize: 10, letterSpacing: '0.14em', display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 4 }}>
        {col.label}{active && <span style={{ fontSize: 9 }}>▼</span>}
      </button>
      <div className="huc-tip-content">
        <span style={{ position: 'absolute', top: -8, right: 14, width: 12, height: 12, background: '#fff', borderTop: '2px solid var(--ink-900)', borderLeft: '2px solid var(--ink-900)', transform: 'rotate(45deg)' }} />
        <div style={{ fontFamily: 'var(--font-sans)', fontWeight: 900, fontSize: 11, letterSpacing: '0.06em', color: 'var(--ink-900)', textTransform: 'uppercase' }}>{col.name}</div>
        <div style={{ marginTop: 4, fontFamily: 'var(--font-sans)', fontWeight: 500, fontSize: 11, lineHeight: 1.45, color: 'var(--ink-700)' }}>{col.desc}</div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Update `lib/scoring.ts` SCORE_FORMULA constant if needed** — already updated in Task 2.

- [ ] **Step 3: Commit**

```bash
git add components/Leaderboard.tsx
git -c commit.gpgsign=false commit -m "feat(leaderboard): use sortLeaderboard, ta column, MP label"
```

---

## Task 16: Rewrite `components/PlayerProfile.tsx`

**Files:**
- Modify: `components/PlayerProfile.tsx`

- [ ] **Step 1: Replace the `SeasonTotals` and `GameLog` types, and computeGameScore call**

Open the file. Find the type block at top:

```ts
type SeasonTotals = {
  name: string; role: string; gp: number;
  g: number; a: number; b: number; d: number; t: number; stl: number; pp: number; pd: number;
  apps_green: number; apps_red: number;
};

type GameLog = {
  matchday_id: number; round_number: number; date: string;
  team: string; green_score: number | null; red_score: number | null;
  g: number; a: number; b: number; d: number; t: number; stl: number; pp: number; is_mvp: number;
};
```

Replace with:

```ts
type SeasonTotals = {
  name: string; role: string; matches_played: number;
  g: number; a: number; b: number; ta: number; d: number; stl: number; pp: number; pd: number;
  apps_green: number; apps_red: number;
};

type MatchLog = {
  match_id: number; round_number: number; match_number: number; date: string;
  team: 'green' | 'red'; green_score: number | null; red_score: number | null;
  g: number; a: number; b: number; ta: number; d: number; stl: number; pp: number;
};
```

Then update the function signature:

```ts
export default function PlayerProfile({ totals, log }: { totals: SeasonTotals; log: MatchLog[] }) {
```

Replace `totals.gp` references with `totals.matches_played`. Replace any `t:` reads with `ta:`. The import `computeGameScore` should be changed to `computeMatchScore`:

```ts
import { computeScore, computeMatchScore, formatScore } from '@/lib/scoring';
```

Find every `computeGameScore(...)` call site. Replace with:

```ts
computeMatchScore({
  g: g.g, a: g.a, b: g.b, ta: g.ta, d: g.d, stl: g.stl,
  team_score: g.team === 'green' ? (g.green_score ?? 0) : (g.red_score ?? 0),
  opp_score:  g.team === 'green' ? (g.red_score ?? 0)   : (g.green_score ?? 0),
})
```

Update labels: every `T` display label becomes `TA`. Goals + Assists sparkline calculation stays same.

- [ ] **Step 2: Type-check**

```bash
npx tsc --noEmit
```

Expected: no errors in `components/PlayerProfile.tsx`.

- [ ] **Step 3: Commit**

```bash
git add components/PlayerProfile.tsx
git -c commit.gpgsign=false commit -m "feat(profile): per-match log, ta rename, matches_played"
```

---

## Task 17: Update `app/dia-thu/[id]/page.tsx` to use new shape

**Files:**
- Modify: `app/dia-thu/[id]/page.tsx`

- [ ] **Step 1: Replace contents**

```tsx
import { notFound } from 'next/navigation';
import { getPlayer, getActiveSeason, getSeasonLeaderboard, getPlayerMatchLog } from '@/lib/db';
import NavBar from '@/components/NavBar';
import Footer from '@/components/Footer';
import PlayerProfile from '@/components/PlayerProfile';

export const dynamic = 'force-dynamic';

export default async function PlayerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const player = getPlayer(id);
  if (!player) notFound();

  const season = getActiveSeason();
  if (!season) notFound();

  const rows = getSeasonLeaderboard(season.id);
  const totalsRow = rows.find(r => r.player_id === id);
  if (!totalsRow) notFound();

  const log = getPlayerMatchLog(id, season.id).map(l => ({
    match_id: l.match_id,
    round_number: l.round_number,
    match_number: l.match_number,
    date: l.date,
    team: l.team,
    green_score: l.green_score,
    red_score: l.red_score,
    g: l.g, a: l.a, b: l.b, ta: l.ta, d: l.d, stl: l.stl, pp: l.pp,
  }));

  return (
    <>
      <NavBar season={`MÙA ${season.number}`} nextGame={null} />
      <main style={{ maxWidth: 1240, margin: '0 auto', padding: '28px 24px 56px' }}>
        <PlayerProfile totals={totalsRow} log={log} />
      </main>
      <Footer />
    </>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add app/dia-thu/[id]/page.tsx
git -c commit.gpgsign=false commit -m "feat(profile-page): per-match log from new schema"
```

---

## Task 18: Update `components/MatchdayCard.tsx` to render per-match scores

**Files:**
- Modify: `components/MatchdayCard.tsx`

- [ ] **Step 1: Replace contents**

```tsx
type MatchSummary = {
  id: number;
  match_number: number;
  green_score: number | null;
  red_score: number | null;
  status: 'upcoming' | 'completed' | 'cancelled';
  mvp_name: string | null;
};

type MatchdaySummary = {
  id: number;
  round_number: number;
  date: string;
  status: 'upcoming' | 'completed' | 'postponed' | 'cancelled';
  matches: MatchSummary[];
};

export default function MatchdayCard({ matchday }: { matchday: MatchdaySummary }) {
  const isCompleted = matchday.status === 'completed';
  const label = labelForStatus(matchday.status);

  return (
    <article style={{ background: '#fff', border: '1px solid var(--ink-200)', borderRadius: 12, boxShadow: '0 4px 0 var(--ink-900)', padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 11, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--green-700)' }}>
          VÒNG {matchday.round_number} · {matchday.date.toUpperCase()}
        </div>
        <span style={{ padding: '3px 8px', border: '1.5px solid var(--ink-300)', borderRadius: 4, fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 9, letterSpacing: '0.14em', color: 'var(--ink-500)', textTransform: 'uppercase' }}>
          {label}
        </span>
      </div>

      {matchday.matches.map(m => <MatchRow key={m.id} match={m} />)}

      {isCompleted && (
        <div style={{ paddingTop: 8, borderTop: '1px dashed var(--ink-200)', display: 'flex', flexDirection: 'column', gap: 6 }}>
          {matchday.matches.filter(m => m.status === 'completed' && m.mvp_name).map(m => (
            <div key={m.id} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ padding: '3px 8px', background: 'var(--ink-900)', color: 'var(--yellow-500)', borderRadius: 4, fontFamily: 'var(--font-sans)', fontWeight: 900, fontSize: 10, letterSpacing: '0.08em' }}>★ MVP T{m.match_number}</span>
              <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: 13, color: 'var(--ink-900)' }}>{m.mvp_name}</span>
            </div>
          ))}
        </div>
      )}
    </article>
  );
}

function MatchRow({ match }: { match: MatchSummary }) {
  if (match.status !== 'completed' || match.green_score === null || match.red_score === null) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, opacity: match.status === 'cancelled' ? 0.4 : 1 }}>
        <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 10, letterSpacing: '0.12em', color: 'var(--ink-500)' }}>T{match.match_number}</span>
        <span style={{ width: 22, height: 22, borderRadius: 999, background: 'var(--green-500)', border: '2px solid var(--ink-900)' }} />
        <span style={{ fontFamily: 'var(--font-display)', fontWeight: 900, fontStyle: 'italic', fontSize: 18, color: 'var(--ink-500)' }}>vs</span>
        <span style={{ width: 22, height: 22, borderRadius: 999, background: 'var(--red-500)', border: '2px solid var(--ink-900)' }} />
      </div>
    );
  }
  const greenWon = match.green_score > match.red_score;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
      <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 10, letterSpacing: '0.12em', color: 'var(--ink-500)' }}>T{match.match_number}</span>
      <span style={{ width: 28, height: 28, borderRadius: 999, background: 'var(--green-500)', border: '2px solid var(--ink-900)', opacity: greenWon ? 1 : 0.4 }} />
      <span style={{ fontFamily: 'var(--font-num)', fontVariantNumeric: 'tabular-nums', fontWeight: 900, fontStyle: 'italic', fontSize: 22, lineHeight: 1, display: 'flex', alignItems: 'baseline', gap: 4 }}>
        <span style={{ color: greenWon ? 'var(--ink-900)' : 'var(--ink-500)' }}>{match.green_score}</span>
        <span style={{ color: 'var(--ink-300)', fontStyle: 'normal', fontWeight: 700, fontSize: 16 }}>–</span>
        <span style={{ color: !greenWon ? 'var(--ink-900)' : 'var(--ink-500)' }}>{match.red_score}</span>
      </span>
      <span style={{ width: 28, height: 28, borderRadius: 999, background: 'var(--red-500)', border: '2px solid var(--ink-900)', opacity: !greenWon ? 1 : 0.4 }} />
    </div>
  );
}

function labelForStatus(s: string): string {
  switch (s) {
    case 'completed': return 'KẾT THÚC';
    case 'upcoming':  return 'SẮP TỚI';
    case 'postponed': return 'HOÃN';
    case 'cancelled': return 'HỦY';
    default: return s.toUpperCase();
  }
}
```

- [ ] **Step 2: Commit**

```bash
git add components/MatchdayCard.tsx
git -c commit.gpgsign=false commit -m "feat(matchday-card): render per-match scores and MVPs"
```

---

## Task 19: Rewrite `app/page.tsx` (homepage) with King/Queen panel + new shape

**Files:**
- Modify: `app/page.tsx`

- [ ] **Step 1: Replace contents**

```tsx
import Link from 'next/link';
import {
  getActiveSeason, getSeasonLeaderboard, getMatchdays,
  getMatchesForMatchday, getMatchMvp, getPlayer,
} from '@/lib/db';
import { seedIfEmpty } from '@/lib/seed';
import { sortLeaderboard } from '@/lib/leaderboard';
import { formatScore } from '@/lib/scoring';
import NavBar from '@/components/NavBar';
import Footer from '@/components/Footer';
import Leaderboard from '@/components/Leaderboard';
import MatchdayCard from '@/components/MatchdayCard';

export const dynamic = 'force-dynamic';

export default function HomePage() {
  seedIfEmpty();

  const season = getActiveSeason();
  if (!season) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--font-sans)', color: 'var(--ink-500)' }}>
        Chưa có mùa nào. Hãy vào trang admin để bắt đầu.
      </div>
    );
  }

  const rows = getSeasonLeaderboard(season.id);
  const ranked = sortLeaderboard(rows);

  const king  = ranked.find(r => r.gender === 'male')   ?? null;
  const queen = ranked.find(r => r.gender === 'female') ?? null;

  const matchdays = getMatchdays(season.id);
  const completed = matchdays.filter(m => m.status === 'completed');
  const upcoming  = matchdays.filter(m => m.status === 'upcoming').sort((a, b) => a.round_number - b.round_number);

  const recentCompleted = completed.slice(0, 4);
  const nextGame = upcoming[0] ? `${upcoming[0].date} · ${upcoming[0].time}` : null;
  const seasonLabel = `MÙA ${season.number}`;

  const matchdaySummaries = recentCompleted.map(md => ({
    id: md.id,
    round_number: md.round_number,
    date: md.date,
    status: md.status,
    matches: getMatchesForMatchday(md.id).map(m => {
      const mvpId = m.status === 'completed' ? getMatchMvp(m.id) : null;
      return {
        id: m.id,
        match_number: m.match_number,
        green_score: m.green_score,
        red_score: m.red_score,
        status: m.status,
        mvp_name: mvpId ? getPlayer(mvpId)?.name ?? null : null,
      };
    }),
  }));

  const upcomingSummaries = upcoming.slice(0, 2).map(md => ({
    id: md.id,
    round_number: md.round_number,
    date: md.date,
    status: md.status,
    matches: getMatchesForMatchday(md.id).map(m => ({
      id: m.id,
      match_number: m.match_number,
      green_score: null,
      red_score: null,
      status: m.status,
      mvp_name: null,
    })),
  }));

  return (
    <>
      <NavBar season={seasonLabel} nextGame={nextGame} />
      <main style={{ maxWidth: 1240, margin: '0 auto', padding: '28px 24px 56px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 360px', gap: 24, alignItems: 'start' }}>
          <Leaderboard rows={rows} season={`${seasonLabel} · VÒNG ${completed.length}/${season.total_rounds}`} />

          <aside style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <KingQueenPanel king={king} queen={queen} />

            {matchdaySummaries.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <SidebarHeader title="Vòng gần nhất" sub={matchdaySummaries[0].date} />
                {matchdaySummaries.map(md => <MatchdayCard key={md.id} matchday={md} />)}
              </div>
            )}

            {upcomingSummaries.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <SidebarHeader title="Sắp tới" sub={`Vòng ${upcomingSummaries[0].round_number} · ${upcomingSummaries[0].date}`} />
                {upcomingSummaries.map(md => <MatchdayCard key={md.id} matchday={md} />)}
              </div>
            )}
          </aside>
        </div>
      </main>
      <Footer />
    </>
  );
}

function SidebarHeader({ title, sub }: { title: string; sub: string }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 2, padding: '0 4px' }}>
      <h3 style={{ margin: 0, fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 18, color: 'var(--ink-900)', letterSpacing: '-0.01em' }}>{title}</h3>
      <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 500, fontSize: 12, color: 'var(--ink-500)' }}>{sub}</span>
    </div>
  );
}

type Royal = { player_id: string; name: string; score: number } | null;

function KingQueenPanel({ king, queen }: { king: Royal; queen: Royal }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <SidebarHeader title="Đua King / Queen" sub="Top theo Score · cả mùa" />
      <div style={{ background: '#fff', border: '1px solid var(--ink-200)', borderRadius: 12, boxShadow: '0 4px 0 var(--ink-900)', overflow: 'hidden' }}>
        <RoyalRow label="KING"  emoji="♔" royal={king} />
        <div style={{ height: 1, background: 'var(--ink-200)' }} />
        <RoyalRow label="QUEEN" emoji="♕" royal={queen} />
      </div>
    </div>
  );
}

function RoyalRow({ label, emoji, royal }: { label: string; emoji: string; royal: Royal }) {
  return (
    <Link href={royal ? `/dia-thu/${royal.player_id}` : '#'} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 16px', textDecoration: 'none', color: 'inherit' }}>
      <span style={{ width: 36, height: 36, borderRadius: 999, background: 'var(--yellow-500)', border: '2px solid var(--ink-900)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--font-display)', fontWeight: 900, fontSize: 18, color: 'var(--ink-900)' }}>{emoji}</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 10, letterSpacing: '0.14em', color: 'var(--ink-500)' }}>{label}</div>
        <div style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 14, color: 'var(--ink-900)' }}>{royal?.name ?? '—'}</div>
      </div>
      {royal && (
        <span style={{ fontFamily: 'var(--font-num)', fontVariantNumeric: 'tabular-nums', fontWeight: 900, fontStyle: 'italic', fontSize: 20, color: 'var(--green-700)' }}>{formatScore(royal.score)}</span>
      )}
    </Link>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add app/page.tsx
git -c commit.gpgsign=false commit -m "feat(home): King/Queen panel, per-match matchday cards"
```

---

## Task 20: Update `app/tran-dau/page.tsx` (public matchday list)

**Files:**
- Modify: `app/tran-dau/page.tsx`

- [ ] **Step 1: Read existing file**

```bash
cat app/tran-dau/page.tsx
```

- [ ] **Step 2: Rewrite to use new shape**

Replace the entire file contents:

```tsx
import { getActiveSeason, getMatchdays, getMatchesForMatchday, getMatchMvp, getPlayer } from '@/lib/db';
import NavBar from '@/components/NavBar';
import Footer from '@/components/Footer';
import MatchdayCard from '@/components/MatchdayCard';

export const dynamic = 'force-dynamic';

export default function MatchdaysPage() {
  const season = getActiveSeason();
  if (!season) return null;

  const matchdays = getMatchdays(season.id);
  const summaries = matchdays.map(md => ({
    id: md.id,
    round_number: md.round_number,
    date: md.date,
    status: md.status,
    matches: getMatchesForMatchday(md.id).map(m => {
      const mvpId = m.status === 'completed' ? getMatchMvp(m.id) : null;
      return {
        id: m.id,
        match_number: m.match_number,
        green_score: m.green_score,
        red_score: m.red_score,
        status: m.status,
        mvp_name: mvpId ? getPlayer(mvpId)?.name ?? null : null,
      };
    }),
  }));

  return (
    <>
      <NavBar season={`MÙA ${season.number}`} nextGame={null} />
      <main style={{ maxWidth: 920, margin: '0 auto', padding: '28px 24px 56px', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <h1 style={{ fontFamily: 'var(--font-display)', fontWeight: 900, fontStyle: 'italic', fontSize: 36, letterSpacing: '-0.025em', color: 'var(--ink-900)' }}>Tất cả vòng đấu</h1>
        {summaries.map(md => <MatchdayCard key={md.id} matchday={md} />)}
      </main>
      <Footer />
    </>
  );
}
```

- [ ] **Step 3: Commit**

```bash
git add app/tran-dau/page.tsx
git -c commit.gpgsign=false commit -m "feat(matchdays-page): per-match shape"
```

---

## Task 21: Create `components/MatchOverview.tsx` (new match view)

**Files:**
- Create: `components/MatchOverview.tsx`

- [ ] **Step 1: Create file**

```tsx
import { computeMatchScore, formatScore } from '@/lib/scoring';
import { deriveMatchMvp, type MatchPlayerRow } from '@/lib/mvp';

type RosterEntry = {
  player_id: string;
  name: string;
  gender: 'male' | 'female';
  role: string;
  number: number | null;
  team: 'green' | 'red';
  g: number; a: number; b: number; ta: number; d: number; stl: number; pp: number;
};

type Props = {
  matchday: { round_number: number; date: string; venue: string };
  match: { id: number; match_number: number; green_score: number | null; red_score: number | null; status: string };
  roster: RosterEntry[];
};

export default function MatchOverview({ matchday, match, roster }: Props) {
  const gs = match.green_score ?? 0;
  const rs = match.red_score ?? 0;
  const greenWon = match.status === 'completed' && gs > rs;
  const redWon   = match.status === 'completed' && rs > gs;

  const mvp = match.status === 'completed'
    ? deriveMatchMvp(
        roster.map(r => ({
          player_id: r.player_id, gender: r.gender, team: r.team,
          g: r.g, a: r.a, b: r.b, ta: r.ta, d: r.d, stl: r.stl, pp: r.pp,
        })) as MatchPlayerRow[],
        gs, rs,
      )
    : null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <header style={{ background: '#fff', border: '2px solid var(--ink-900)', borderRadius: 16, boxShadow: '0 4px 0 var(--ink-900)', padding: '20px 24px' }}>
        <div style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 11, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--ink-500)' }}>
          VÒNG {matchday.round_number} · TRẬN {match.match_number} · {matchday.date}
        </div>
        <div style={{ marginTop: 6, display: 'flex', alignItems: 'baseline', gap: 18 }}>
          <ScoreBadge color="var(--green-500)" win={greenWon} value={match.status === 'completed' ? gs : null} />
          <span style={{ fontFamily: 'var(--font-display)', fontWeight: 900, fontStyle: 'italic', fontSize: 24, color: 'var(--ink-500)' }}>vs</span>
          <ScoreBadge color="var(--red-500)" win={redWon} value={match.status === 'completed' ? rs : null} />
        </div>
        <div style={{ marginTop: 8, fontFamily: 'var(--font-sans)', fontWeight: 500, fontSize: 12, color: 'var(--ink-500)' }}>{matchday.venue}</div>
        {mvp && (
          <div style={{ marginTop: 12, display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ padding: '3px 8px', background: 'var(--ink-900)', color: 'var(--yellow-500)', borderRadius: 4, fontFamily: 'var(--font-sans)', fontWeight: 900, fontSize: 10, letterSpacing: '0.08em' }}>★ MVP</span>
            <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 14, color: 'var(--ink-900)' }}>
              {roster.find(r => r.player_id === mvp.player_id)?.name}
            </span>
          </div>
        )}
      </header>

      <TeamTable label="GREEN" color="var(--green-500)" textColor="var(--ink-900)" roster={roster.filter(r => r.team === 'green')} matchScores={{ team: gs, opp: rs }} mvpId={mvp?.player_id ?? null} />
      <TeamTable label="RED"   color="var(--red-500)"   textColor="#fff"           roster={roster.filter(r => r.team === 'red')}   matchScores={{ team: rs, opp: gs }} mvpId={mvp?.player_id ?? null} />
    </div>
  );
}

function ScoreBadge({ color, win, value }: { color: string; win: boolean; value: number | null }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <span style={{ width: 32, height: 32, borderRadius: 999, background: color, border: '2px solid var(--ink-900)', opacity: value !== null && !win ? 0.5 : 1 }} />
      <span style={{ fontFamily: 'var(--font-num)', fontVariantNumeric: 'tabular-nums', fontWeight: 900, fontStyle: 'italic', fontSize: 36, color: value !== null && win ? 'var(--ink-900)' : 'var(--ink-500)' }}>
        {value ?? '—'}
      </span>
    </div>
  );
}

function TeamTable({ label, color, textColor, roster, matchScores, mvpId }: {
  label: string; color: string; textColor: string;
  roster: RosterEntry[]; matchScores: { team: number; opp: number }; mvpId: string | null;
}) {
  const enriched = roster.map(r => ({
    ...r,
    score: computeMatchScore({
      g: r.g, a: r.a, b: r.b, ta: r.ta, d: r.d, stl: r.stl,
      team_score: matchScores.team, opp_score: matchScores.opp,
    }),
  }));
  enriched.sort((a, b) => b.score - a.score);

  return (
    <div style={{ background: '#fff', border: '1px solid var(--ink-200)', borderRadius: 14, boxShadow: '0 4px 0 var(--ink-900)', overflow: 'hidden' }}>
      <div style={{ background: color, padding: '10px 16px', borderBottom: '2px solid var(--ink-900)', display: 'flex', alignItems: 'center', gap: 10 }}>
        <span style={{ width: 14, height: 14, borderRadius: 999, background: '#fff', border: '2px solid var(--ink-900)' }} />
        <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 11, letterSpacing: '0.12em', color: textColor }}>{label}</span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '20px minmax(0,1fr) 60px 30px 30px 30px 30px 30px 30px 30px', gap: 6, alignItems: 'center', padding: '10px 16px', background: 'var(--ink-50, #f7f7f7)', borderBottom: '1px solid var(--ink-200)', fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 9, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--ink-500)' }}>
        <div/>
        <div>Đĩa thủ</div>
        <div style={{ textAlign: 'right' }}>Điểm</div>
        <div style={{ textAlign: 'right' }}>G</div>
        <div style={{ textAlign: 'right' }}>A</div>
        <div style={{ textAlign: 'right' }}>B</div>
        <div style={{ textAlign: 'right' }}>TA</div>
        <div style={{ textAlign: 'right' }}>D</div>
        <div style={{ textAlign: 'right' }}>STL</div>
        <div style={{ textAlign: 'right' }}>PP</div>
      </div>
      {enriched.map(r => (
        <div key={r.player_id} style={{ display: 'grid', gridTemplateColumns: '20px minmax(0,1fr) 60px 30px 30px 30px 30px 30px 30px 30px', gap: 6, alignItems: 'center', padding: '10px 16px', borderBottom: '1px solid var(--ink-100)', background: r.player_id === mvpId ? 'var(--yellow-100)' : '#fff' }}>
          <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 900, fontSize: 11, color: 'var(--ink-900)' }}>{r.player_id === mvpId ? '★' : ''}</span>
          <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: 13, color: 'var(--ink-900)' }}>{r.name}</span>
          <span style={{ textAlign: 'right', fontFamily: 'var(--font-num)', fontVariantNumeric: 'tabular-nums', fontWeight: 900, fontStyle: 'italic', fontSize: 15, color: 'var(--green-700)' }}>{formatScore(r.score)}</span>
          {(['g','a','b','ta','d','stl','pp'] as const).map(k => (
            <span key={k} style={{ textAlign: 'right', fontFamily: 'var(--font-num)', fontVariantNumeric: 'tabular-nums', fontWeight: 700, fontSize: 13, color: 'var(--ink-700)' }}>{r[k]}</span>
          ))}
        </div>
      ))}
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add components/MatchOverview.tsx
git -c commit.gpgsign=false commit -m "feat(match-overview): two-team match view with derived MVP"
```

---

## Task 22: Create `app/tran-dau/[matchId]/page.tsx`

**Files:**
- Create: `app/tran-dau/[matchId]/page.tsx`

- [ ] **Step 1: Create file**

```tsx
import { notFound } from 'next/navigation';
import { getMatch, getMatchday, getRoster, getActiveSeason } from '@/lib/db';
import NavBar from '@/components/NavBar';
import Footer from '@/components/Footer';
import MatchOverview from '@/components/MatchOverview';

export const dynamic = 'force-dynamic';

export default async function MatchPage({ params }: { params: Promise<{ matchId: string }> }) {
  const { matchId } = await params;
  const match = getMatch(Number(matchId));
  if (!match) notFound();
  const matchday = getMatchday(match.matchday_id);
  if (!matchday) notFound();
  const roster = getRoster(match.id);
  const season = getActiveSeason();

  return (
    <>
      <NavBar season={season ? `MÙA ${season.number}` : ''} nextGame={null} />
      <main style={{ maxWidth: 1080, margin: '0 auto', padding: '28px 24px 56px' }}>
        <MatchOverview matchday={matchday} match={match} roster={roster} />
      </main>
      <Footer />
    </>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add app/tran-dau/[matchId]/page.tsx
git -c commit.gpgsign=false commit -m "feat(match-page): public match overview route"
```

---

## Task 23: Update `app/admin/lich-tran/page.tsx` (admin schedule list)

**Files:**
- Modify: `app/admin/lich-tran/page.tsx`

- [ ] **Step 1: Update file**

The existing page reads `green_score` / `red_score` from `m` (matchday). Those columns no longer exist on `matchdays`. Replace the past-matchday display block (the `{past.map(m => …)}` section) to read matches and summarise.

Change the imports:

```ts
import { getActiveSeason, getMatchdays, getMatchesForMatchday } from '@/lib/db';
```

Replace the section that iterates `past.map(m => …)` with:

```tsx
{past.map(m => {
  const matches = getMatchesForMatchday(m.id);
  return (
    <div key={m.id} style={{ background: '#fff', border: '1px solid var(--ink-200)', borderRadius: 12, boxShadow: '0 2px 0 var(--ink-900)', padding: '12px 14px', display: 'flex', alignItems: 'center', gap: 12, marginBottom: 10 }}>
      <div style={{ width: 40, height: 40, borderRadius: 8, background: 'var(--green-050)', border: '1.5px solid var(--ink-200)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 7, letterSpacing: '0.12em', color: 'var(--ink-500)' }}>VÒNG</span>
        <span style={{ fontFamily: 'var(--font-num)', fontWeight: 900, fontStyle: 'italic', fontSize: 18, lineHeight: 1, color: 'var(--ink-900)' }}>{m.round_number}</span>
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 14, color: 'var(--ink-900)' }}>{m.date}</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2, marginTop: 2 }}>
          {matches.map(mt => (
            <div key={mt.id} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 9, color: 'var(--ink-500)' }}>T{mt.match_number}</span>
              <span style={{ width: 8, height: 8, borderRadius: 999, background: 'var(--green-500)', border: '1.5px solid var(--ink-900)' }} />
              <span style={{ fontFamily: 'var(--font-num)', fontWeight: 800, fontStyle: 'italic', fontSize: 13, color: 'var(--ink-700)' }}>
                {mt.green_score ?? '—'}–{mt.red_score ?? '—'}
              </span>
              <span style={{ width: 8, height: 8, borderRadius: 999, background: 'var(--red-500)', border: '1.5px solid var(--ink-900)' }} />
            </div>
          ))}
        </div>
      </div>
      <AdminChip variant="soft">{matches.filter(mt => mt.status === 'completed').length}/{matches.length}</AdminChip>
    </div>
  );
})}
```

The upcoming hero card needs the "CHỈNH SỬA" link to point at the roster editor:

```tsx
<Link href={`/admin/lich-tran/${m.id}/sua`} style={{ all: 'unset', cursor: 'pointer' }}>
  <AdminChip variant="paper">CHỈNH SỬA</AdminChip>
</Link>
```

(This link already exists. Leave it.)

- [ ] **Step 2: Commit**

```bash
git add app/admin/lich-tran/page.tsx
git -c commit.gpgsign=false commit -m "feat(admin-schedule): show matches under matchdays"
```

---

## Task 24: Create roster editor at `app/admin/lich-tran/[matchdayId]/sua/page.tsx`

**Files:**
- Create: `app/admin/lich-tran/[matchdayId]/sua/page.tsx`
- Create: `app/admin/lich-tran/[matchdayId]/sua/RosterEditor.tsx`

- [ ] **Step 1: Server page**

`app/admin/lich-tran/[matchdayId]/sua/page.tsx`:

```tsx
import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/auth';
import { getMatchday, getMatchesForMatchday, getRoster, getAllPlayers } from '@/lib/db';
import { AdminShell, SectionHead } from '@/components/admin/AdminShell';
import RosterEditor from './RosterEditor';

export const dynamic = 'force-dynamic';

export default async function EditMatchdayPage({ params }: { params: Promise<{ matchdayId: string }> }) {
  await requireAdmin();
  const { matchdayId } = await params;
  const matchday = getMatchday(Number(matchdayId));
  if (!matchday) notFound();

  const matches = getMatchesForMatchday(matchday.id);
  const rosters = matches.map(m => ({ match: m, roster: getRoster(m.id) }));
  const allPlayers = getAllPlayers();

  return (
    <AdminShell>
      <div style={{ padding: '20px 18px 0' }}>
        <SectionHead eyebrow={`VÒNG ${matchday.round_number} · ${matchday.date}`} title="Chỉnh sửa roster" />
        <RosterEditor matchday={matchday} rosters={rosters} allPlayers={allPlayers} />
      </div>
    </AdminShell>
  );
}
```

- [ ] **Step 2: Client component**

`app/admin/lich-tran/[matchdayId]/sua/RosterEditor.tsx`:

```tsx
'use client';

import { useState } from 'react';
import { AdminButton } from '@/components/admin/AdminShell';

type Player = { id: string; name: string; gender: 'male' | 'female'; role: string };
type Match  = { id: number; match_number: number; status: string };
type RosterRow = { player_id: string; team: 'green' | 'red' };
type RosterBlock = { match: Match; roster: { player_id: string; team: 'green' | 'red' }[] };

export default function RosterEditor({
  matchday, rosters, allPlayers,
}: {
  matchday: { id: number; round_number: number };
  rosters: RosterBlock[];
  allPlayers: Player[];
}) {
  const [state, setState] = useState<Record<number, Record<string, 'green' | 'red' | 'off'>>>(() => {
    const init: Record<number, Record<string, 'green' | 'red' | 'off'>> = {};
    for (const { match, roster } of rosters) {
      init[match.id] = {};
      for (const p of allPlayers) init[match.id][p.id] = 'off';
      for (const r of roster) init[match.id][r.player_id] = r.team;
    }
    return init;
  });
  const [saving, setSaving] = useState<number | null>(null);
  const [error, setError] = useState('');

  function setAssignment(matchId: number, playerId: string, team: 'green' | 'red' | 'off') {
    setState(s => ({ ...s, [matchId]: { ...s[matchId], [playerId]: team } }));
  }

  async function save(matchId: number) {
    setSaving(matchId);
    setError('');
    const rows: RosterRow[] = Object.entries(state[matchId])
      .filter(([, t]) => t !== 'off')
      .map(([player_id, t]) => ({ player_id, team: t as 'green' | 'red' }));
    const res = await fetch(`/api/matches/${matchId}/roster`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rows }),
    });
    if (!res.ok) setError('Không lưu được roster. Có thể trận đã hoàn tất.');
    setSaving(null);
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      {rosters.map(({ match }) => (
        <section key={match.id} style={{ background: '#fff', border: '2px solid var(--ink-900)', borderRadius: 14, boxShadow: '0 4px 0 var(--ink-900)', padding: '14px 16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <strong style={{ fontFamily: 'var(--font-sans)', fontWeight: 900, fontSize: 14, color: 'var(--ink-900)' }}>TRẬN {match.match_number}</strong>
            <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: 11, color: 'var(--ink-500)' }}>{match.status === 'completed' ? 'ĐÃ KẾT THÚC — khoá roster' : 'CHỌN ĐỘI CHO TỪNG ĐĨA THỦ'}</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {allPlayers.map(p => {
              const cur = state[match.id][p.id];
              return (
                <div key={p.id} style={{ display: 'grid', gridTemplateColumns: '1fr auto auto auto', gap: 8, alignItems: 'center', padding: '6px 0' }}>
                  <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: 13, color: 'var(--ink-900)' }}>{p.name}</span>
                  <TeamButton label="GREEN" color="var(--green-500)" active={cur === 'green'} disabled={match.status === 'completed'} onClick={() => setAssignment(match.id, p.id, 'green')} />
                  <TeamButton label="RED"   color="var(--red-500)"   active={cur === 'red'}   disabled={match.status === 'completed'} onClick={() => setAssignment(match.id, p.id, 'red')} />
                  <TeamButton label="OFF"   color="var(--ink-100)"   active={cur === 'off'}   disabled={match.status === 'completed'} onClick={() => setAssignment(match.id, p.id, 'off')} />
                </div>
              );
            })}
          </div>
          {match.status !== 'completed' && (
            <div style={{ marginTop: 12 }}>
              <AdminButton fullWidth variant="primary" onClick={() => save(match.id)}>
                {saving === match.id ? 'Đang lưu…' : `Lưu roster trận ${match.match_number}`}
              </AdminButton>
            </div>
          )}
        </section>
      ))}
      {error && <div style={{ padding: '10px 14px', background: 'var(--red-100)', border: '1px solid var(--red-500)', borderRadius: 8, color: 'var(--red-600)', fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: 13 }}>{error}</div>}
    </div>
  );
}

function TeamButton({ label, color, active, disabled, onClick }: { label: string; color: string; active: boolean; disabled: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        all: 'unset', cursor: disabled ? 'not-allowed' : 'pointer',
        padding: '4px 10px', borderRadius: 999,
        border: '2px solid var(--ink-900)', background: active ? color : '#fff',
        fontFamily: 'var(--font-sans)', fontWeight: 900, fontSize: 10, letterSpacing: '0.12em',
        color: active && label === 'RED' ? '#fff' : 'var(--ink-900)',
        opacity: disabled ? 0.5 : 1,
      }}
    >{label}</button>
  );
}
```

- [ ] **Step 3: Commit**

```bash
git add app/admin/lich-tran/[matchdayId]/sua/
git -c commit.gpgsign=false commit -m "feat(admin): per-match roster editor"
```

---

## Task 25: Update `app/admin/ket-qua/page.tsx` + `UploadForm.tsx` to pick match

**Files:**
- Modify: `app/admin/ket-qua/page.tsx`
- Modify: `app/admin/ket-qua/UploadForm.tsx`

- [ ] **Step 1: Update server page**

```tsx
import { requireAdmin } from '@/lib/auth';
import { getActiveSeason, getMatchesForSeason } from '@/lib/db';
import { AdminShell, SectionHead } from '@/components/admin/AdminShell';
import UploadForm from './UploadForm';

export const dynamic = 'force-dynamic';

export default async function ResultsPage() {
  await requireAdmin();
  const season = getActiveSeason();
  const matches = season ? getMatchesForSeason(season.id) : [];
  const open = matches.filter(m => m.status === 'upcoming');

  return (
    <AdminShell>
      <div style={{ padding: '20px 18px 0' }}>
        <SectionHead eyebrow="CSV · BẢNG ĐIỂM TRẬN" title="Ghi kết quả" />
        <p style={{ margin: '0 0 18px 0', fontFamily: 'var(--font-sans)', fontWeight: 500, fontSize: 13, color: 'var(--ink-500)', lineHeight: 1.45 }}>
          Chọn trận đấu chưa ghi → dán hoặc tải CSV.
        </p>
        <UploadForm openMatches={open} />
      </div>
    </AdminShell>
  );
}
```

- [ ] **Step 2: Update client form**

Replace `app/admin/ket-qua/UploadForm.tsx` — change props and request bodies. The full file:

```tsx
'use client';

import { useState, useRef } from 'react';
import { AdminButton, AdminChip } from '@/components/admin/AdminShell';

type OpenMatch = { id: number; match_number: number; round_number: number; date: string };
type ParsedRow = { name: string; team: 'green' | 'red'; g: number; a: number; b: number; ta: number; d: number; stl: number; pp: number };
type Preview = { match_id: number; green_score: number; red_score: number; rows: ParsedRow[] };

export default function UploadForm({ openMatches }: { openMatches: OpenMatch[] }) {
  const [selectedMatch, setSelectedMatch] = useState<number | ''>(openMatches[0]?.id ?? '');
  const [preview, setPreview] = useState<Preview | null>(null);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  async function handleFile(file: File) {
    if (!selectedMatch) { setError('Chọn trận đấu trước.'); return; }
    setError('');
    const text = await file.text();
    const res = await fetch('/api/upload/parse', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ csv: text, match_id: selectedMatch }),
    });
    if (!res.ok) { setError('Không đọc được file. Kiểm tra định dạng CSV.'); return; }
    setPreview(await res.json());
  }

  async function handleSave() {
    if (!preview) return;
    setSaving(true);
    const res = await fetch('/api/upload/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(preview),
    });
    if (res.ok) setSaved(true);
    else { setError('Lỗi khi lưu kết quả.'); setSaving(false); }
  }

  if (saved) return (
    <div style={{ textAlign: 'center', padding: '40px 20px' }}>
      <div style={{ fontFamily: 'var(--font-display)', fontWeight: 900, fontStyle: 'italic', fontSize: 28, color: 'var(--green-700)' }}>Ghi trận xong!</div>
      <div style={{ marginTop: 8, fontFamily: 'var(--font-sans)', fontWeight: 500, fontSize: 14, color: 'var(--ink-500)' }}>Bảng xếp hạng đã được cập nhật.</div>
      <button onClick={() => { setPreview(null); setSaved(false); }} style={{ marginTop: 20, all: 'unset', cursor: 'pointer', padding: '10px 18px', fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 13, border: '2px solid var(--ink-900)', borderRadius: 10, boxShadow: '0 2px 0 var(--ink-900)', background: '#fff', color: 'var(--ink-900)' }}>Ghi trận khác</button>
    </div>
  );

  if (preview) {
    const matchInfo = openMatches.find(m => m.id === preview.match_id);
    return (
      <div>
        <div style={{ background: '#fff', border: '2px solid var(--ink-900)', borderRadius: 10, boxShadow: '0 2px 0 var(--ink-900)', padding: '10px 12px', display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
          <div style={{ width: 32, height: 32, borderRadius: 6, background: 'var(--green-500)', border: '2px solid var(--ink-900)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, fontFamily: 'var(--font-sans)', fontWeight: 900, fontSize: 9, color: '#fff' }}>CSV</div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 13, color: 'var(--ink-900)' }}>{preview.rows.length} đĩa thủ · đã đọc</div>
            <div style={{ marginTop: 1, fontFamily: 'var(--font-sans)', fontWeight: 500, fontSize: 11, color: 'var(--ink-500)' }}>Vòng {matchInfo?.round_number} · Trận {matchInfo?.match_number}</div>
          </div>
          <AdminChip variant="green">OK</AdminChip>
        </div>

        <div style={{ background: 'var(--yellow-500)', border: '2px solid var(--ink-900)', borderRadius: 14, boxShadow: '0 4px 0 var(--ink-900)', padding: '14px 16px', marginBottom: 14 }}>
          <div style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 9, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--ink-900)' }}>TỶ SỐ TRẬN · TỪ FILE</div>
          <div style={{ marginTop: 6, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 14 }}>
            <span style={{ width: 22, height: 22, borderRadius: 999, background: 'var(--green-500)', border: '2px solid var(--ink-900)' }} />
            <div style={{ fontFamily: 'var(--font-num)', fontWeight: 900, fontStyle: 'italic', fontSize: 36, lineHeight: 1, display: 'flex', alignItems: 'baseline', gap: 8 }}>
              <span>{preview.green_score}</span>
              <span style={{ fontStyle: 'normal', fontWeight: 700, fontSize: 24, color: 'var(--ink-700)' }}>–</span>
              <span>{preview.red_score}</span>
            </div>
            <span style={{ width: 22, height: 22, borderRadius: 999, background: 'var(--red-500)', border: '2px solid var(--ink-900)' }} />
          </div>
        </div>

        <div style={{ background: '#fff', border: '1px solid var(--ink-200)', borderRadius: 12, boxShadow: '0 4px 0 var(--ink-900)', overflow: 'hidden', marginBottom: 16 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '20px minmax(0,1fr) 28px 28px 28px 28px 28px 28px 28px', gap: 6, alignItems: 'center', padding: '10px 12px', background: 'var(--green-050)', borderBottom: '1px solid var(--ink-200)', fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 9, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--ink-500)' }}>
            <div/>
            <div>Đĩa thủ</div>
            <div style={{ textAlign: 'right' }}>G</div>
            <div style={{ textAlign: 'right' }}>A</div>
            <div style={{ textAlign: 'right' }}>B</div>
            <div style={{ textAlign: 'right' }}>TA</div>
            <div style={{ textAlign: 'right' }}>D</div>
            <div style={{ textAlign: 'right' }}>STL</div>
            <div style={{ textAlign: 'right' }}>PP</div>
          </div>
          {preview.rows.map((r, i) => (
            <div key={i} style={{ display: 'grid', gridTemplateColumns: '20px minmax(0,1fr) 28px 28px 28px 28px 28px 28px 28px', gap: 6, alignItems: 'center', padding: '9px 12px', borderBottom: i < preview.rows.length - 1 ? '1px solid var(--ink-100)' : 'none' }}>
              <span style={{ width: 12, height: 12, borderRadius: 999, background: r.team === 'green' ? 'var(--green-500)' : 'var(--red-500)', border: '1.5px solid var(--ink-900)' }} />
              <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: 12, color: 'var(--ink-900)' }}>{r.name}</span>
              {(['g','a','b','ta','d','stl','pp'] as const).map(k => (
                <div key={k} style={{ textAlign: 'right', fontFamily: 'var(--font-num)', fontVariantNumeric: 'tabular-nums', fontWeight: 800, fontSize: 12, color: 'var(--ink-700)' }}>{r[k]}</div>
              ))}
            </div>
          ))}
        </div>

        {error && <div style={{ padding: '10px 14px', background: 'var(--red-100)', border: '1px solid var(--red-500)', borderRadius: 8, fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: 13, color: 'var(--red-600)', marginBottom: 12 }}>{error}</div>}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <AdminButton fullWidth size="lg" variant="primary" onClick={handleSave}>
            {saving ? 'Đang lưu…' : `Xác nhận · Lưu trận`}
          </AdminButton>
          <AdminButton fullWidth variant="ghost" onClick={() => setPreview(null)}>Chọn file khác</AdminButton>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div style={{ marginBottom: 16 }}>
        <label style={{ display: 'block', fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 10, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--ink-500)', marginBottom: 8 }}>TRẬN ĐẤU</label>
        <select value={selectedMatch} onChange={e => setSelectedMatch(Number(e.target.value))} style={{ width: '100%', background: '#fff', border: '2px solid var(--ink-900)', borderRadius: 10, boxShadow: '0 2px 0 var(--ink-900)', padding: '0 14px', height: 50, fontFamily: 'var(--font-sans)', fontWeight: 600, fontSize: 15, color: 'var(--ink-900)', cursor: 'pointer' }}>
          {openMatches.map(m => (
            <option key={m.id} value={m.id}>Vòng {m.round_number} · Trận {m.match_number} · {m.date}</option>
          ))}
          {openMatches.length === 0 && <option value="">Không có trận đấu nào để ghi</option>}
        </select>
      </div>

      <div
        style={{ background: '#fff', border: '2px dashed var(--ink-900)', borderRadius: 14, padding: '32px 20px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, textAlign: 'center' }}
        onDragOver={e => e.preventDefault()}
        onDrop={e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) handleFile(f); }}
      >
        <div style={{ width: 56, height: 56, borderRadius: 999, background: 'var(--yellow-500)', border: '2px solid var(--ink-900)', boxShadow: '0 2px 0 var(--ink-900)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
        </div>
        <div style={{ fontFamily: 'var(--font-display)', fontWeight: 900, fontStyle: 'italic', fontSize: 22, lineHeight: 1, letterSpacing: '-0.02em', color: 'var(--ink-900)' }}>
          Kéo file CSV<br/>vào đây<span style={{ color: 'var(--green-500)' }}>.</span>
        </div>
        <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 500, fontSize: 12, color: 'var(--ink-500)' }}>hoặc</span>
        <AdminButton variant="ink" size="md" onClick={() => fileRef.current?.click()}>Chọn file từ thiết bị</AdminButton>
        <input ref={fileRef} type="file" accept=".csv,text/csv" style={{ display: 'none' }} onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f); }} />
      </div>

      <div style={{ marginTop: 16, background: 'var(--green-050)', border: '1.5px solid var(--green-700)', borderRadius: 10, padding: '12px 14px' }}>
        <div style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 12, color: 'var(--green-700)' }}>Định dạng CSV</div>
        <div style={{ marginTop: 3, fontFamily: 'var(--font-sans)', fontWeight: 500, fontSize: 12, color: 'var(--ink-700)', lineHeight: 1.45 }}>
          Cột: <strong>name, team, g, a, b, ta, d, stl, pp</strong><br/>
          team = <strong>green</strong> hoặc <strong>red</strong>
        </div>
      </div>

      {error && <div style={{ marginTop: 12, padding: '10px 14px', background: 'var(--red-100)', border: '1px solid var(--red-500)', borderRadius: 8, fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: 13, color: 'var(--red-600)' }}>{error}</div>}
    </div>
  );
}
```

- [ ] **Step 3: Commit**

```bash
git add app/admin/ket-qua/
git -c commit.gpgsign=false commit -m "feat(admin-results): pick match, ta column, drop MVP from CSV"
```

---

## Task 26: Update `app/admin/dia-thu/them/page.tsx` for gender selector

**Files:**
- Modify: `app/admin/dia-thu/them/page.tsx`

- [ ] **Step 1: Read existing file**

```bash
cat app/admin/dia-thu/them/page.tsx
```

- [ ] **Step 2: Add gender segmented control**

The existing file uses `role` and `status` segmented controls. Remove `status`, add `gender`. Change the POST body to include `gender` and drop `status`.

Find the status block (any "Đang chơi"/"Tạm nghỉ" segmented control). Replace its label and options with gender:

```tsx
{/* gender */}
<div>
  <label style={{ display: 'block', fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 10, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--ink-500)', marginBottom: 8 }}>GIỚI TÍNH</label>
  <div style={{ display: 'flex', gap: 8 }}>
    {(['male','female'] as const).map(g => (
      <button key={g} type="button" onClick={() => setGender(g)}
        style={{ all: 'unset', cursor: 'pointer', flex: 1, padding: '12px 0', textAlign: 'center', borderRadius: 10, border: '2px solid var(--ink-900)', fontFamily: 'var(--font-sans)', fontWeight: 900, fontSize: 12, letterSpacing: '0.08em', background: gender === g ? 'var(--ink-900)' : '#fff', color: gender === g ? 'var(--yellow-500)' : 'var(--ink-900)' }}>
        {g === 'male' ? 'NAM' : 'NỮ'}
      </button>
    ))}
  </div>
</div>
```

State must include `const [gender, setGender] = useState<'male'|'female'>('male');`. POST body must send `{ name, gender, role, number }` and drop `status`.

- [ ] **Step 3: Commit**

```bash
git add app/admin/dia-thu/them/page.tsx
git -c commit.gpgsign=false commit -m "feat(admin-add-player): gender selector replaces status"
```

---

## Task 27: Update `app/admin/dia-thu/page.tsx` (player roster list)

**Files:**
- Modify: `app/admin/dia-thu/page.tsx`

- [ ] **Step 1: Read file**

```bash
cat app/admin/dia-thu/page.tsx
```

- [ ] **Step 2: Replace any reference to `p.status` with `p.gender` chip**

Find the status chip in each player row. Replace with:

```tsx
<AdminChip variant={p.gender === 'female' ? 'paper' : 'soft'}>
  {p.gender === 'female' ? 'NỮ' : 'NAM'}
</AdminChip>
```

- [ ] **Step 3: Commit**

```bash
git add app/admin/dia-thu/page.tsx
git -c commit.gpgsign=false commit -m "feat(admin-players): show gender chip"
```

---

## Task 28: Type-check, build, smoke test

**Files:** none

- [ ] **Step 1: Full type-check**

```bash
npx tsc --noEmit
```

Expected: zero errors.

- [ ] **Step 2: Run all tests**

```bash
npm test
```

Expected: all tests pass.

- [ ] **Step 3: Build**

```bash
npm run build
```

Expected: build completes, no type errors, all routes compile.

- [ ] **Step 4: Smoke test in dev**

```bash
rm -rf data/ .next/
npm run dev
```

Open `http://localhost:3000` in browser, verify:
- Homepage loads with leaderboard
- King and Queen panel shows top male + top female
- Matchday cards show two matches each with per-match scores
- Click any player row → profile page loads, per-match log shows correct columns
- Click any matchday's score → match overview loads at `/tran-dau/[matchId]` (if linked)
- `/tran-dau` lists all matchdays

In separate window, log in to admin (`/admin/login`, password from `.env.local`):
- `/admin/lich-tran` shows matchdays with match status counts
- `/admin/lich-tran/<id>/sua` allows team assignment per match
- `/admin/ket-qua` shows match picker (not matchday picker), upload CSV works
- `/admin/dia-thu/them` has gender selector
- Create a new matchday → 2 matches auto-created → assign roster → upload results → leaderboard updates

- [ ] **Step 5: Commit any final fixes from smoke test**

```bash
git add -A
git -c commit.gpgsign=false commit -m "fix: smoke test cleanups"
```

(Skip if nothing to commit.)

---

## Self-Review (run before handoff)

The plan was self-reviewed against the spec:

- **Spec coverage:**
  - Schema entities (seasons, players, matchdays, matches, player_match) → Task 7
  - Score formula + computeMatchScore → Tasks 1, 2
  - State machines (matchday/match status) → Task 7 (schema CHECK), used throughout
  - Leaderboard + tiebreakers (incl. female-first) → Tasks 3, 4, 7, 15
  - King/Queen → Task 19 (homepage panel) + Task 7 (`archiveSeason` helper)
  - Match overview view → Tasks 21, 22
  - Admin lifecycle (B) — create matchday auto-spawns matches → Task 9; roster pre-game editor → Task 24; results entry → Tasks 13, 14, 25
  - Migration (wipe) → Task 7 step 1

- **Placeholder scan:** None. Every step has concrete code or commands.

- **Type consistency:** `LeaderboardEntry`, `MatchPlayerRow`, `RankedEntry` referenced consistently. `ta` rename applied everywhere. `t` field is gone.

- **Ambiguity:** CSV upload auto-creates missing players as `male`/`HANDLER` — explicit note in Task 14 explains this needs admin follow-up.

- **Gaps fixed inline:** Added Task 27 (player roster list page) which was implied but not in original list. Added gender selector state in Task 26 details.
