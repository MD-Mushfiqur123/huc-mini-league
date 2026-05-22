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
      { number: 3, total_rounds: 8, is_active: 0, ended_at: null },
    ]);
    const { getDb } = await import('../db');
    const rows = getDb().prepare('SELECT number, status FROM seasons ORDER BY number').all() as Array<{ number: number; status: string }>;
    expect(rows).toEqual([
      { number: 1, status: 'archived' },
      { number: 2, status: 'active' },
      { number: 3, status: 'archived' },
    ]);
  });
});

describe('getActiveSeason / getDraftSeason', () => {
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

  it('getDraftSeason returns the row with status=draft', async () => {
    const { getDb, getDraftSeason } = await import('../db');
    getDb().prepare(`INSERT INTO seasons (number, status, total_weeks, games_per_week) VALUES (1, 'draft', 5, 2)`).run();
    const s = getDraftSeason();
    expect(s?.number).toBe(1);
    expect(s?.status).toBe('draft');
  });

  it('getDraftSeason returns null when no draft exists', async () => {
    const { getDb, getDraftSeason } = await import('../db');
    getDb().prepare(`INSERT INTO seasons (number, status, total_weeks, games_per_week) VALUES (1, 'archived', 5, 2)`).run();
    expect(getDraftSeason()).toBeNull();
  });
});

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
    expect(() => createSeason({ total_weeks: 5, games_per_week: 2 })).toThrow(/a draft season already exists/i);
  });

  it('throws if an active season exists', async () => {
    const { getDb, createSeason } = await import('../db');
    getDb().prepare(`INSERT INTO seasons (number, status, total_weeks, games_per_week) VALUES (1, 'active', 5, 2)`).run();
    expect(() => createSeason({ total_weeks: 5, games_per_week: 2 })).toThrow(/an active season already exists/i);
  });

  it('allows creation when only archived seasons exist', async () => {
    const { getDb, createSeason } = await import('../db');
    getDb().prepare(`INSERT INTO seasons (number, status, total_weeks, games_per_week) VALUES (1, 'archived', 5, 2)`).run();
    const s = createSeason({ total_weeks: 5, games_per_week: 2 });
    expect(s.number).toBe(2);
    expect(s.status).toBe('draft');
  });
});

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

  it('clears planned_start_date when null is supplied', async () => {
    const { createSeason, updateDraftSeason } = await import('../db');
    const s = createSeason({ total_weeks: 5, games_per_week: 2, planned_start_date: '01/11/2026' });
    const updated = updateDraftSeason(s.id, { planned_start_date: null });
    expect(updated.planned_start_date).toBeNull();
  });

  it('clears planned_start_date when empty string is supplied', async () => {
    const { createSeason, updateDraftSeason } = await import('../db');
    const s = createSeason({ total_weeks: 5, games_per_week: 2, planned_start_date: '01/11/2026' });
    const updated = updateDraftSeason(s.id, { planned_start_date: '' });
    expect(updated.planned_start_date).toBeNull();
  });
});

describe('activateSeason', () => {
  it('flips draft → active and stamps started_at', async () => {
    const { createSeason, activateSeason } = await import('../db');
    const s = createSeason({ total_weeks: 5, games_per_week: 2 });
    const activated = activateSeason(s.id);
    expect(activated.status).toBe('active');
    expect(activated.started_at).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(new Date(activated.started_at!).getFullYear()).toBeGreaterThanOrEqual(2026);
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

  it('rejects when season id does not exist', async () => {
    const { activateSeason } = await import('../db');
    expect(() => activateSeason(9999)).toThrow(/not found/i);
  });
});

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

describe('archiveSeason', () => {
  it('flips active → archived, stamps ended_at, snapshots king/queen', async () => {
    const { getDb, createSeason, activateSeason, archiveSeason } = await import('../db');
    getDb().prepare(`INSERT INTO players (id, name, gender) VALUES ('king-1', 'King', 'male')`).run();
    getDb().prepare(`INSERT INTO players (id, name, gender) VALUES ('queen-1', 'Queen', 'female')`).run();
    const s = createSeason({ total_weeks: 5, games_per_week: 2 });
    activateSeason(s.id);
    archiveSeason(s.id, 'king-1', 'queen-1');
    const row = getDb().prepare('SELECT * FROM seasons WHERE id = ?').get(s.id) as {
      status: string; ended_at: string | null; king_player_id: string | null; queen_player_id: string | null;
    };
    expect(row.status).toBe('archived');
    expect(row.ended_at).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(row.king_player_id).toBe('king-1');
    expect(row.queen_player_id).toBe('queen-1');
  });

  it('rejects when season is not active (draft)', async () => {
    const { createSeason, archiveSeason } = await import('../db');
    const s = createSeason({ total_weeks: 5, games_per_week: 2 });
    expect(() => archiveSeason(s.id, null, null)).toThrow(/active/i);
  });

  it('rejects when season id does not exist', async () => {
    const { archiveSeason } = await import('../db');
    expect(() => archiveSeason(9999, null, null)).toThrow(/not found/i);
  });
});

describe('createMatchdayWithMatches', () => {
  it('inserts exactly games_per_week matches', async () => {
    const { createSeason, activateSeason, createMatchdayWithMatches } = await import('../db');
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
