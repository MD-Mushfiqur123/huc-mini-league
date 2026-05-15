import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';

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
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS players (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'HANDLER',
      number INTEGER,
      status TEXT NOT NULL DEFAULT 'active'
    );

    CREATE TABLE IF NOT EXISTS matchdays (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      season_id INTEGER NOT NULL REFERENCES seasons(id),
      round_number INTEGER NOT NULL,
      date TEXT NOT NULL,
      time TEXT NOT NULL DEFAULT '17:00',
      venue TEXT NOT NULL DEFAULT 'Sân Hồ Tây',
      notes TEXT,
      green_score INTEGER,
      red_score INTEGER,
      mvp_player_id TEXT REFERENCES players(id),
      status TEXT NOT NULL DEFAULT 'upcoming'
    );

    CREATE TABLE IF NOT EXISTS player_stats (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      matchday_id INTEGER NOT NULL REFERENCES matchdays(id),
      player_id TEXT NOT NULL REFERENCES players(id),
      team TEXT NOT NULL,
      g INTEGER NOT NULL DEFAULT 0,
      a INTEGER NOT NULL DEFAULT 0,
      b INTEGER NOT NULL DEFAULT 0,
      d INTEGER NOT NULL DEFAULT 0,
      t INTEGER NOT NULL DEFAULT 0,
      stl INTEGER NOT NULL DEFAULT 0,
      pp INTEGER NOT NULL DEFAULT 0,
      is_mvp INTEGER NOT NULL DEFAULT 0
    );

    CREATE INDEX IF NOT EXISTS idx_player_stats_player ON player_stats(player_id);
    CREATE INDEX IF NOT EXISTS idx_player_stats_matchday ON player_stats(matchday_id);
    CREATE INDEX IF NOT EXISTS idx_matchdays_season ON matchdays(season_id);
  `);
}

// ── Season helpers ──────────────────────────────────────────
export type Season = {
  id: number;
  number: number;
  total_rounds: number;
  started_at: string | null;
  ended_at: string | null;
  is_active: number;
};

export function getActiveSeason(): Season | null {
  const db = getDb();
  return db.prepare('SELECT * FROM seasons WHERE is_active = 1 ORDER BY number DESC LIMIT 1').get() as Season | null;
}

export function getAllSeasons(): Season[] {
  return getDb().prepare('SELECT * FROM seasons ORDER BY number DESC').all() as Season[];
}

export function createSeason(number: number, totalRounds: number): Season {
  const db = getDb();
  db.prepare('UPDATE seasons SET is_active = 0').run();
  const result = db.prepare(
    'INSERT INTO seasons (number, total_rounds, started_at, is_active) VALUES (?, ?, date(\'now\'), 1)'
  ).run(number, totalRounds);
  return db.prepare('SELECT * FROM seasons WHERE id = ?').get(result.lastInsertRowid) as Season;
}

// ── Player helpers ──────────────────────────────────────────
export type Player = {
  id: string;
  name: string;
  role: string;
  number: number | null;
  status: string;
};

export function getAllPlayers(): Player[] {
  return getDb().prepare('SELECT * FROM players ORDER BY name').all() as Player[];
}

export function getPlayer(id: string): Player | null {
  return getDb().prepare('SELECT * FROM players WHERE id = ?').get(id) as Player | null;
}

export function upsertPlayer(p: Omit<Player, 'id'> & { id?: string }): Player {
  const db = getDb();
  const id = p.id || p.name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
  db.prepare(`
    INSERT INTO players (id, name, role, number, status)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET name=excluded.name, role=excluded.role, number=excluded.number, status=excluded.status
  `).run(id, p.name, p.role, p.number ?? null, p.status);
  return db.prepare('SELECT * FROM players WHERE id = ?').get(id) as Player;
}

// ── Matchday helpers ─────────────────────────────────────────
export type Matchday = {
  id: number;
  season_id: number;
  round_number: number;
  date: string;
  time: string;
  venue: string;
  notes: string | null;
  green_score: number | null;
  red_score: number | null;
  mvp_player_id: string | null;
  status: string;
};

export function getMatchdays(seasonId: number): Matchday[] {
  return getDb().prepare('SELECT * FROM matchdays WHERE season_id = ? ORDER BY round_number DESC').all(seasonId) as Matchday[];
}

export function getMatchday(id: number): Matchday | null {
  return getDb().prepare('SELECT * FROM matchdays WHERE id = ?').get(id) as Matchday | null;
}

export function createMatchday(data: Omit<Matchday, 'id' | 'green_score' | 'red_score' | 'mvp_player_id' | 'status'>): Matchday {
  const db = getDb();
  const result = db.prepare(`
    INSERT INTO matchdays (season_id, round_number, date, time, venue, notes, status)
    VALUES (?, ?, ?, ?, ?, ?, 'upcoming')
  `).run(data.season_id, data.round_number, data.date, data.time, data.venue, data.notes ?? null);
  return db.prepare('SELECT * FROM matchdays WHERE id = ?').get(result.lastInsertRowid) as Matchday;
}

// ── Stat helpers ─────────────────────────────────────────────
export type PlayerStat = {
  id: number;
  matchday_id: number;
  player_id: string;
  team: string;
  g: number; a: number; b: number; d: number; t: number; stl: number; pp: number;
  is_mvp: number;
};

export function getMatchdayStats(matchdayId: number): PlayerStat[] {
  return getDb().prepare('SELECT * FROM player_stats WHERE matchday_id = ?').all(matchdayId) as PlayerStat[];
}

export function getPlayerGameLog(playerId: string): (PlayerStat & Matchday)[] {
  return getDb().prepare(`
    SELECT ps.*, m.round_number, m.date, m.green_score, m.red_score, m.season_id
    FROM player_stats ps
    JOIN matchdays m ON m.id = ps.matchday_id
    WHERE ps.player_id = ?
    ORDER BY m.round_number
  `).all(playerId) as (PlayerStat & Matchday)[];
}

export type SeasonStats = {
  player_id: string;
  name: string;
  role: string;
  gp: number;
  g: number; a: number; b: number; d: number; t: number; stl: number; pp: number;
  pd: number;
  apps_green: number;
  apps_red: number;
};

export function getSeasonLeaderboard(seasonId: number): SeasonStats[] {
  return getDb().prepare(`
    SELECT
      p.id as player_id, p.name, p.role,
      COUNT(*) as gp,
      SUM(ps.g) as g,
      SUM(ps.a) as a,
      SUM(ps.b) as b,
      SUM(ps.d) as d,
      SUM(ps.t) as t,
      SUM(ps.stl) as stl,
      SUM(ps.pp) as pp,
      SUM(CASE WHEN ps.team = 'green' THEN m.green_score - m.red_score
               ELSE m.red_score - m.green_score END) as pd,
      SUM(CASE WHEN ps.team = 'green' THEN 1 ELSE 0 END) as apps_green,
      SUM(CASE WHEN ps.team = 'red'   THEN 1 ELSE 0 END) as apps_red
    FROM player_stats ps
    JOIN players p ON p.id = ps.player_id
    JOIN matchdays m ON m.id = ps.matchday_id AND m.season_id = ?
    GROUP BY ps.player_id
  `).all(seasonId) as SeasonStats[];
}

export function saveMatchdayResults(
  matchdayId: number,
  greenScore: number,
  redScore: number,
  mvpPlayerId: string | null,
  stats: Array<{ player_id: string; team: string; g: number; a: number; b: number; d: number; t: number; stl: number; pp: number; is_mvp: boolean }>
) {
  const db = getDb();
  const tx = db.transaction(() => {
    db.prepare('DELETE FROM player_stats WHERE matchday_id = ?').run(matchdayId);
    db.prepare('UPDATE matchdays SET green_score=?, red_score=?, mvp_player_id=?, status=\'completed\' WHERE id=?')
      .run(greenScore, redScore, mvpPlayerId, matchdayId);
    const insert = db.prepare(`
      INSERT INTO player_stats (matchday_id, player_id, team, g, a, b, d, t, stl, pp, is_mvp)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const s of stats) {
      insert.run(matchdayId, s.player_id, s.team, s.g, s.a, s.b, s.d, s.t, s.stl, s.pp, s.is_mvp ? 1 : 0);
    }
  });
  tx();
}
