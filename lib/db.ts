import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';
import { deriveMatchMvp, type MatchPlayerRow } from './mvp';
import type { Gender, LeaderboardEntry } from './leaderboard';

const DB_PATH = process.env.HUC_DB_PATH ?? path.join(process.cwd(), 'data', 'huc.db');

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
  migrateSeasonsV1toV2(db);
  migrateMatchdaysV1toV2(db);
  ensurePlayerNameUniqueIndex(db);
}

function ensurePlayerNameUniqueIndex(db: Database.Database) {
  const dups = db.prepare(
    `SELECT name COLLATE NOCASE AS k, COUNT(*) AS n FROM players GROUP BY k HAVING n > 1`
  ).all() as Array<{ k: string; n: number }>;
  if (dups.length > 0) {
    console.warn(
      `[huc] skip players.name unique index — duplicate names exist: ${dups.map(d => `${d.k}(${d.n})`).join(', ')}`
    );
    return;
  }
  db.exec(`CREATE UNIQUE INDEX IF NOT EXISTS idx_players_name_unique ON players(name COLLATE NOCASE)`);
}

export class DuplicatePlayerNameError extends Error {
  constructor(public readonly name: string) {
    super(`Player name already exists: ${name}`);
    this.name = 'DuplicatePlayerNameError';
  }
}

function addColumnIfMissing(db: Database.Database, table: string, column: string, defSql: string) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  if (cols.some(c => c.name === column)) return;
  db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${defSql}`);
}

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
  db.exec(`DELETE FROM matchdays WHERE status = 'cancelled'`);
  db.exec(`UPDATE matchdays SET status = 'upcoming' WHERE status = 'postponed'`);
}

// ── Season ──────────────────────────────────────────────────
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

export function getActiveSeason(): Season | null {
  return (getDb().prepare(`SELECT * FROM seasons WHERE status = 'active' LIMIT 1`).get() as Season | undefined) ?? null;
}

export function getDraftSeason(): Season | null {
  return (getDb().prepare(`SELECT * FROM seasons WHERE status = 'draft' LIMIT 1`).get() as Season | undefined) ?? null;
}

export function getAllSeasons(): Season[] {
  return getDb().prepare('SELECT * FROM seasons ORDER BY number DESC').all() as Season[];
}

export type CreateSeasonInput = {
  total_weeks: number;
  games_per_week: number;
  planned_start_date?: string | null;
};

export function createSeason(input: CreateSeasonInput): Season {
  const normalizedDate = input.planned_start_date || null;
  if (normalizedDate) assertDateFormat(normalizedDate, 'season.planned_start_date');
  if (input.total_weeks < 1) throw new Error('total_weeks must be >= 1');
  if (input.games_per_week < 1) throw new Error('games_per_week must be >= 1');

  const db = getDb();
  return db.transaction(() => {
    const existing = db.prepare(`SELECT status FROM seasons WHERE status IN ('draft','active')`).get() as { status: string } | undefined;
    if (existing) {
      const article = existing.status === 'active' ? 'an' : 'a';
      throw new Error(`Cannot create season: ${article} ${existing.status} season already exists`);
    }

    const row = db.prepare(`SELECT COALESCE(MAX(number), 0) + 1 AS next FROM seasons`).get() as { next: number };
    const next = row.next;

    const result = db.prepare(
      `INSERT INTO seasons (number, status, total_weeks, games_per_week, planned_start_date)
       VALUES (?, 'draft', ?, ?, ?)`
    ).run(next, input.total_weeks, input.games_per_week, normalizedDate);

    return db.prepare('SELECT * FROM seasons WHERE id = ?').get(result.lastInsertRowid) as Season;
  })();
}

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
    const normalizedDate = input.planned_start_date === undefined
      ? undefined
      : (input.planned_start_date || null); // '' → null, null stays null, valid date stays
    if (normalizedDate) assertDateFormat(normalizedDate, 'season.planned_start_date');

    const next = {
      total_weeks: input.total_weeks ?? current.total_weeks,
      games_per_week: input.games_per_week ?? current.games_per_week,
      planned_start_date: normalizedDate === undefined ? current.planned_start_date : normalizedDate,
    };

    db.prepare(
      `UPDATE seasons SET total_weeks = ?, games_per_week = ?, planned_start_date = ? WHERE id = ?`
    ).run(next.total_weeks, next.games_per_week, next.planned_start_date, id);

    return db.prepare('SELECT * FROM seasons WHERE id = ?').get(id) as Season;
  })();
}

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

export function archiveSeason(seasonId: number, kingId: string | null, queenId: string | null): void {
  const db = getDb();
  db.transaction(() => {
    const current = db.prepare('SELECT status FROM seasons WHERE id = ?').get(seasonId) as { status: string } | undefined;
    if (!current) throw new Error(`Season ${seasonId} not found`);
    if (current.status !== 'active') throw new Error(`Season ${seasonId} is ${current.status}, only active seasons can be archived`);
    db.prepare(
      `UPDATE seasons SET status = 'archived', ended_at = date('now'),
         king_player_id = ?, queen_player_id = ? WHERE id = ?`
    ).run(kingId, queenId, seasonId);
  })();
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
  const clash = db.prepare(
    `SELECT id FROM players WHERE name = ? COLLATE NOCASE AND id <> ?`
  ).get(p.name, id) as { id: string } | undefined;
  if (clash) throw new DuplicatePlayerNameError(p.name);
  try {
    db.prepare(`
      INSERT INTO players (id, name, gender, role, number)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET name=excluded.name, gender=excluded.gender, role=excluded.role, number=excluded.number
    `).run(id, p.name, p.gender, p.role, p.number ?? null);
  } catch (e) {
    if (e instanceof Error && /UNIQUE constraint failed: .*players.*name/i.test(e.message)) {
      throw new DuplicatePlayerNameError(p.name);
    }
    throw e;
  }
  return db.prepare('SELECT * FROM players WHERE id = ?').get(id) as Player;
}

export function findPlayerByName(name: string): Player | null {
  return getDb().prepare('SELECT * FROM players WHERE name = ? COLLATE NOCASE').get(name) as Player | null;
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
  week_number: number;
  date: string;
  time: string;
  venue: string;
  notes: string | null;
  status: 'upcoming' | 'completed' | 'postponed' | 'cancelled';
};

const DDMMYYYY_RE = /^\d{2}\/\d{2}\/\d{4}$/;
const HHMM_RE = /^\d{2}:\d{2}$/;

export function assertDateFormat(date: string, field = 'matchday.date'): void {
  if (!DDMMYYYY_RE.test(date)) {
    throw new Error(`${field} must be DD/MM/YYYY, got: ${date}`);
  }
}

export function assertTimeFormat(time: string): void {
  if (!HHMM_RE.test(time)) {
    throw new Error(`matchday.time must be HH:MM, got: ${time}`);
  }
}

export function getMatchdays(seasonId: number): Matchday[] {
  return getDb().prepare('SELECT * FROM matchdays WHERE season_id = ? ORDER BY week_number DESC').all(seasonId) as Matchday[];
}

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

export function getMatchday(id: number): Matchday | null {
  return getDb().prepare('SELECT * FROM matchdays WHERE id = ?').get(id) as Matchday | null;
}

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

export function updateMatchdayStatus(id: number, status: Matchday['status']): void {
  if (status === 'cancelled') throw new Error('Use deleteMatchday to cancel a week');
  getDb().prepare('UPDATE matchdays SET status = ? WHERE id = ?').run(status, id);
}

export function deleteMatchday(id: number): void {
  getDb().prepare('DELETE FROM matchdays WHERE id = ?').run(id);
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

export function getMatchesForSeason(seasonId: number): (Match & { week_number: number; date: string })[] {
  return getDb().prepare(`
    SELECT m.*, md.week_number, md.date
    FROM matches m
    JOIN matchdays md ON md.id = m.matchday_id
    WHERE md.season_id = ?
    ORDER BY md.week_number ASC, m.match_number ASC
  `).all(seasonId) as (Match & { week_number: number; date: string })[];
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
  g: number; a: number; b: number; ta: number; d: number; stl: number; c: number; pp: number;
};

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

export function getRoster(matchId: number): (PlayerMatch & { name: string; gender: Gender; role: string; number: number | null })[] {
  return getDb().prepare(`
    SELECT pm.*, p.name, p.gender, p.role, p.number
    FROM player_match pm
    JOIN players p ON p.id = pm.player_id
    WHERE pm.match_id = ?
    ORDER BY pm.team, p.name
  `).all(matchId) as (PlayerMatch & { name: string; gender: Gender; role: string; number: number | null })[];
}

export function getRosterTeamMap(matchId: number): Map<string, 'green' | 'red'> {
  const rows = getDb().prepare(
    'SELECT player_id, team FROM player_match WHERE match_id = ?'
  ).all(matchId) as Array<{ player_id: string; team: 'green' | 'red' }>;
  return new Map(rows.map(r => [r.player_id, r.team]));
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

// ── Leaderboard ─────────────────────────────────────────────
export function getSeasonLeaderboard(seasonId: number, maxWeekNumber?: number): LeaderboardEntry[] {
  const filter = maxWeekNumber !== undefined ? 'AND md.week_number <= ?' : '';
  const params: unknown[] = maxWeekNumber !== undefined ? [seasonId, maxWeekNumber] : [seasonId];
  return getDb().prepare(`
    SELECT
      p.id   AS player_id,
      p.name, p.gender, p.role, p.number,
      COALESCE(stats.matches_played, 0) AS matches_played,
      COALESCE(stats.pp, 0)   AS pp,
      COALESCE(stats.g, 0)    AS g,
      COALESCE(stats.a, 0)    AS a,
      COALESCE(stats.b, 0)    AS b,
      COALESCE(stats.ta, 0)   AS ta,
      COALESCE(stats.d, 0)    AS d,
      COALESCE(stats.stl, 0)  AS stl,
      COALESCE(stats.c, 0)    AS c,
      COALESCE(stats.pd, 0)   AS pd,
      COALESCE(stats.apps_green, 0) AS apps_green,
      COALESCE(stats.apps_red, 0)   AS apps_red,
      COALESCE(stats.w, 0)    AS w,
      COALESCE(stats.l, 0)    AS l
    FROM players p
    LEFT JOIN (
      SELECT
        pm.player_id,
        COUNT(*) AS matches_played,
        SUM(pm.pp)  AS pp,
        SUM(pm.g)   AS g,
        SUM(pm.a)   AS a,
        SUM(pm.b)   AS b,
        SUM(pm.ta)  AS ta,
        SUM(pm.d)   AS d,
        SUM(pm.stl) AS stl,
        SUM(pm.c)   AS c,
        SUM(CASE WHEN pm.team='green' THEN m.green_score - m.red_score
                 ELSE m.red_score - m.green_score END) AS pd,
        SUM(CASE WHEN pm.team='green' THEN 1 ELSE 0 END) AS apps_green,
        SUM(CASE WHEN pm.team='red'   THEN 1 ELSE 0 END) AS apps_red,
        SUM(CASE
          WHEN (pm.team='green' AND m.green_score > m.red_score)
            OR (pm.team='red'   AND m.red_score   > m.green_score) THEN 1 ELSE 0 END) AS w,
        SUM(CASE
          WHEN (pm.team='green' AND m.green_score < m.red_score)
            OR (pm.team='red'   AND m.red_score   < m.green_score) THEN 1 ELSE 0 END) AS l
      FROM player_match pm
      JOIN matches  m  ON m.id = pm.match_id
      JOIN matchdays md ON md.id = m.matchday_id
      WHERE md.season_id = ? AND m.status = 'completed' ${filter}
      GROUP BY pm.player_id
    ) stats ON stats.player_id = p.id
  `).all(...params) as LeaderboardEntry[];
}

export function getPlayerMatchLog(playerId: string, seasonId: number): (PlayerMatch & {
  week_number: number; match_number: number; date: string;
  green_score: number | null; red_score: number | null;
})[] {
  return getDb().prepare(`
    SELECT pm.*, md.week_number, m.match_number, md.date, m.green_score, m.red_score
    FROM player_match pm
    JOIN matches  m  ON m.id = pm.match_id
    JOIN matchdays md ON md.id = m.matchday_id
    WHERE pm.player_id = ? AND md.season_id = ? AND m.status = 'completed'
    ORDER BY md.week_number, m.match_number
  `).all(playerId, seasonId) as (PlayerMatch & {
    week_number: number; match_number: number; date: string;
    green_score: number | null; red_score: number | null;
  })[];
}

export function getMatchMvp(matchId: number): string | null {
  const match = getMatch(matchId);
  if (!match || match.status !== 'completed' || match.green_score === null || match.red_score === null) return null;
  const roster = getRoster(matchId);
  const mvp = deriveMatchMvp(
    roster.map(r => ({
      player_id: r.player_id, name: r.name, gender: r.gender, team: r.team,
      g: r.g, a: r.a, b: r.b, ta: r.ta, d: r.d, stl: r.stl, c: r.c, pp: r.pp,
    })) as MatchPlayerRow[],
    match.green_score, match.red_score,
  );
  return mvp?.player_id ?? null;
}

export function finishMatch(matchId: number): void {
  getDb().prepare(`UPDATE matches SET status = 'completed' WHERE id = ?`).run(matchId);
  // Seam: future auto-draft hook subscribes here.
}

/**
 * Wipe one match back to a clean upcoming state. Deletes point_events,
 * zeros player_match stat counters (roster + team kept), nulls scores,
 * resets status to 'upcoming', clears has_point_log. Single transaction.
 */
export function resetMatch(matchId: number): void {
  const db = getDb();
  const tx = db.transaction(() => {
    db.prepare(`DELETE FROM point_events WHERE match_id = ?`).run(matchId);
    db.prepare(`
      UPDATE player_match
      SET g = 0, a = 0, b = 0, ta = 0, d = 0, stl = 0, pp = 0, c = 0
      WHERE match_id = ?
    `).run(matchId);
    db.prepare(`
      UPDATE matches
      SET green_score = NULL, red_score = NULL, status = 'upcoming', has_point_log = 0
      WHERE id = ?
    `).run(matchId);
  });
  tx();
}
