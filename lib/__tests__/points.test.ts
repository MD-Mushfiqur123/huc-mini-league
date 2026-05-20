import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import path from 'path';
import fs from 'fs';
import os from 'os';

let tmpDir: string;
let dbPath: string;

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'huc-points-'));
  dbPath = path.join(tmpDir, 'huc.db');
  process.env.HUC_DB_PATH = dbPath;
  vi.resetModules();
});

afterEach(() => {
  delete process.env.HUC_DB_PATH;
  try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch {}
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
    }, new Map([
      ['g1','green'], ['g2','green'], ['g3','green'], ['g4','green'], ['g5','green'],
      ['ghost','green'],
      ['r1','red'],   ['r2','red'],   ['r3','red'],   ['r4','red'],   ['r5','red'],
    ]));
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
    }, new Map([
      ['g1','green'], ['g2','green'], ['g3','green'], ['g4','green'], ['g5','green'],
      ['r1','red'],   ['r2','red'],   ['r3','red'],   ['r4','red'],   ['r5','red'],
    ]));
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
    }, new Map([
      ['g1','green'], ['g2','green'], ['g3','green'], ['g4','green'], ['g5','green'],
      ['r1','red'],   ['r2','red'],   ['r3','red'],   ['r4','red'],   ['r5','red'],
    ]));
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
    }, new Map([
      ['g1','green'], ['g2','green'], ['g3','green'], ['g4','green'], ['g5','green'],
      ['r1','red'],   ['r2','red'],   ['r3','red'],   ['r4','red'],   ['r5','red'],
    ]));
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
    }, new Map([
      ['g1','green'], ['g2','green'], ['g3','green'], ['g4','green'], ['g5','green'],
      ['r1','red'],   ['r2','red'],   ['r3','red'],   ['r4','red'],   ['r5','red'],
    ]));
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
    }, new Map([
      ['g1','green'], ['g2','green'], ['g3','green'], ['g4','green'], ['g5','green'],
      ['r1','red'],   ['r2','red'],   ['r3','red'],   ['r4','red'],   ['r5','red'],
    ]));
    expect(result.ok).toBe(true);
  });
});

import type { PointInput } from '../points';

async function seedMatchFixture() {
  const db = await import('../db');
  const conn = db.getDb();
  conn.exec(`
    INSERT INTO seasons (number, total_weeks, games_per_week, status) VALUES (1, 5, 2, 'active');
    INSERT INTO matchdays (season_id, week_number, date) VALUES (1, 1, '2026-05-01');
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
  return { matchId: 1, db };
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
    const { matchId, db } = await seedMatchFixture();
    const { appendPoint } = await import('../points');
    const result = appendPoint(matchId, regularGoal('uuid-1'));
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(result.error);
    expect(result.point_number).toBe(1);

    const match = db.getMatch(matchId);
    expect(match!.green_score).toBe(1);
    expect(match!.red_score).toBe(0);
    expect((match as unknown as { has_point_log: number }).has_point_log).toBe(1);

    const conn = db.getDb();
    const pm = conn.prepare('SELECT * FROM player_match WHERE match_id=? AND player_id=?').get(matchId, 'g1');
    expect((pm as { g: number }).g).toBe(1);
    expect((pm as { pp: number }).pp).toBe(1);
    const assister = conn.prepare('SELECT * FROM player_match WHERE match_id=? AND player_id=?').get(matchId, 'g2');
    expect((assister as { a: number }).a).toBe(1);
    expect((assister as { pp: number }).pp).toBe(1);
    const benched = conn.prepare('SELECT * FROM player_match WHERE match_id=? AND player_id=?').get(matchId, 'g6');
    expect((benched as { pp: number } | undefined)?.pp ?? 0).toBe(0);
  });

  it('appended points get monotonic point_numbers', async () => {
    const { matchId } = await seedMatchFixture();
    const { appendPoint } = await import('../points');
    const r1 = appendPoint(matchId, regularGoal('u-a'));
    const r2 = appendPoint(matchId, regularGoal('u-b'));
    expect(r1.ok && r1.point_number).toBe(1);
    expect(r2.ok && r2.point_number).toBe(2);
  });

  it('Callahan: scoring team +1 (not +2); player gets G + C', async () => {
    const { matchId, db } = await seedMatchFixture();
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

    const match = db.getMatch(matchId);
    expect(match!.green_score).toBe(1);

    const scorer = db.getDb().prepare('SELECT * FROM player_match WHERE match_id=? AND player_id=?').get(matchId, 'g1');
    expect((scorer as { g: number }).g).toBe(1);
    expect((scorer as { b: number }).b).toBe(1);
    expect((scorer as { c: number }).c).toBe(1);
  });

  it('idempotent on duplicate client_uuid', async () => {
    const { matchId, db } = await seedMatchFixture();
    const { appendPoint } = await import('../points');
    const r1 = appendPoint(matchId, regularGoal('same-uuid'));
    const r2 = appendPoint(matchId, regularGoal('same-uuid'));
    expect(r1.ok && r1.point_number).toBe(1);
    expect(r2.ok && r2.point_number).toBe(1);

    const count = (db.getDb().prepare('SELECT COUNT(*) AS c FROM point_events WHERE match_id=?').get(matchId) as { c: number }).c;
    expect(count).toBe(1);
  });

  it('sub case: 6 green participants → all get PP+1', async () => {
    const { matchId, db } = await seedMatchFixture();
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

    const allPP = db.getDb().prepare('SELECT player_id, pp FROM player_match WHERE match_id=? ORDER BY player_id').all(matchId);
    const greens = (allPP as Array<{ player_id: string; pp: number }>).filter(r => r.player_id.startsWith('g'));
    const ppByG = Object.fromEntries(greens.map(r => [r.player_id, r.pp]));
    expect(ppByG.g1).toBe(1);
    expect(ppByG.g6).toBe(1);
  });

  it('bench survives recompute: point 2 may bring in a bench player who did not appear in point 1', async () => {
    const { matchId, db } = await seedMatchFixture();
    const { appendPoint } = await import('../points');

    const point1 = appendPoint(matchId, regularGoal('bench-1'));
    expect(point1.ok).toBe(true);

    const benchAfterPoint1 = db.getDb()
      .prepare('SELECT player_id, team FROM player_match WHERE match_id=? AND player_id=?')
      .get(matchId, 'g6') as { player_id: string; team: 'green' | 'red' } | undefined;
    expect(benchAfterPoint1).toBeDefined();
    expect(benchAfterPoint1!.team).toBe('green');

    const point2 = appendPoint(matchId, {
      scoring_team: 'green',
      is_callahan: 0,
      participants_green: ['g1','g2','g3','g4','g6'],
      participants_red:   ['r1','r2','r3','r4','r5'],
      tallies: {
        g6: { g: 1, a: 0, b: 0, ta: 0, d: 0, stl: 0, c: 0 },
        g1: { g: 0, a: 1, b: 0, ta: 0, d: 0, stl: 0, c: 0 },
      },
      client_uuid: 'bench-2',
    });
    expect(point2.ok).toBe(true);

    const g6 = db.getDb().prepare('SELECT g, pp FROM player_match WHERE match_id=? AND player_id=?').get(matchId, 'g6') as { g: number; pp: number };
    expect(g6.g).toBe(1);
    expect(g6.pp).toBe(1);

    const g5 = db.getDb().prepare('SELECT g, pp, team FROM player_match WHERE match_id=? AND player_id=?').get(matchId, 'g5') as { g: number; pp: number; team: string };
    expect(g5.g).toBe(0);
    expect(g5.pp).toBe(1);
    expect(g5.team).toBe('green');

    const r6 = db.getDb().prepare('SELECT pp, team FROM player_match WHERE match_id=? AND player_id=?').get(matchId, 'r6') as { pp: number; team: string };
    expect(r6.pp).toBe(0);
    expect(r6.team).toBe('red');
  });
});

describe('editPoint', () => {
  it('edits an existing point and recomputes aggregates', async () => {
    const { matchId, db } = await seedMatchFixture();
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

    const match = db.getMatch(matchId);
    expect(match!.green_score).toBe(0);
    expect(match!.red_score).toBe(1);
    const g1 = db.getDb().prepare('SELECT g FROM player_match WHERE match_id=? AND player_id=?').get(matchId, 'g1') as { g: number } | undefined;
    expect(g1?.g ?? 0).toBe(0);
  });

  it('returns error when point does not exist', async () => {
    const { matchId } = await seedMatchFixture();
    const { editPoint } = await import('../points');
    const result = editPoint(matchId, 99, regularGoal('nope'));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/not found/i);
  });
});

describe('popLastPoint', () => {
  it('removes the last point and recomputes', async () => {
    const { matchId, db } = await seedMatchFixture();
    const { appendPoint, popLastPoint } = await import('../points');
    appendPoint(matchId, regularGoal('p-1'));
    appendPoint(matchId, regularGoal('p-2'));
    const result = popLastPoint(matchId);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.removed_point_number).toBe(2);

    const match = db.getMatch(matchId);
    expect(match!.green_score).toBe(1);
    const count = (db.getDb().prepare('SELECT COUNT(*) AS c FROM point_events WHERE match_id=?').get(matchId) as { c: number }).c;
    expect(count).toBe(1);
  });

  it('returns error when no points exist', async () => {
    const { matchId } = await seedMatchFixture();
    const { popLastPoint } = await import('../points');
    const result = popLastPoint(matchId);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/no points/i);
  });
});

describe('listPoints', () => {
  it('returns all points ordered by point_number with parsed payloads', async () => {
    const { matchId } = await seedMatchFixture();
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
    const { matchId, db } = await seedMatchFixture();
    const { recomputeMatch } = await import('../points');
    // Manually write a legacy aggregate row
    db.getDb().prepare('UPDATE player_match SET g = 5 WHERE match_id = ? AND player_id = ?').run(matchId, 'g1');
    recomputeMatch(matchId);
    const g1 = db.getDb().prepare('SELECT g FROM player_match WHERE match_id=? AND player_id=?').get(matchId, 'g1') as { g: number };
    expect(g1.g).toBe(5);
  });
});
