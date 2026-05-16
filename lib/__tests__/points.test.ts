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
