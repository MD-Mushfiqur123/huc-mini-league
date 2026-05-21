import { describe, it, expect } from 'vitest';
import { derivePointSummary } from '@/lib/tracker-summary';

const tally = (over: Partial<{ g: number; a: number; b: number; ta: number; d: number; stl: number; c: number }> = {}) => ({
  g: 0, a: 0, b: 0, ta: 0, d: 0, stl: 0, c: 0, ...over,
});

describe('derivePointSummary', () => {
  it('returns scorer + assister for a normal goal', () => {
    const summary = derivePointSummary({
      scoring_team: 'green',
      is_callahan: 0,
      participants_green: ['p1', 'p2', 'p3', 'p4', 'p5'],
      participants_red:   ['p6', 'p7', 'p8', 'p9', 'p10'],
      tallies: {
        p1: tally({ g: 1 }),
        p2: tally({ a: 1 }),
      },
    });
    expect(summary).toEqual({
      scorerPid: 'p1',
      assisterPid: 'p2',
      callahanThrowerPid: null,
    });
  });

  it('returns scorer + thrower for a callahan with recorded TA', () => {
    const summary = derivePointSummary({
      scoring_team: 'green',
      is_callahan: 1,
      participants_green: ['p1', 'p2', 'p3', 'p4', 'p5'],
      participants_red:   ['p6', 'p7', 'p8', 'p9', 'p10'],
      tallies: {
        p1: tally({ g: 1, c: 1 }),
        p7: tally({ ta: 1 }),
      },
    });
    expect(summary).toEqual({
      scorerPid: 'p1',
      assisterPid: null,
      callahanThrowerPid: 'p7',
    });
  });

  it('returns null thrower for a legacy callahan with no opponent TA', () => {
    const summary = derivePointSummary({
      scoring_team: 'red',
      is_callahan: 1,
      participants_green: ['p1', 'p2', 'p3', 'p4', 'p5'],
      participants_red:   ['p6', 'p7', 'p8', 'p9', 'p10'],
      tallies: {
        p6: tally({ g: 1, c: 1 }),
      },
    });
    expect(summary).toEqual({
      scorerPid: 'p6',
      assisterPid: null,
      callahanThrowerPid: null,
    });
  });

  it('ignores TA recorded on a teammate for callahan thrower derivation', () => {
    const summary = derivePointSummary({
      scoring_team: 'green',
      is_callahan: 1,
      participants_green: ['p1', 'p2', 'p3', 'p4', 'p5'],
      participants_red:   ['p6', 'p7', 'p8', 'p9', 'p10'],
      tallies: {
        p1: tally({ g: 1, c: 1 }),
        p2: tally({ ta: 1 }),
        p7: tally({ ta: 1 }),
      },
    });
    expect(summary.callahanThrowerPid).toBe('p7');
  });

  it('returns null scorer when tallies are empty (defensive)', () => {
    const summary = derivePointSummary({
      scoring_team: 'green',
      is_callahan: 0,
      participants_green: ['p1', 'p2', 'p3', 'p4', 'p5'],
      participants_red:   ['p6', 'p7', 'p8', 'p9', 'p10'],
      tallies: {},
    });
    expect(summary.scorerPid).toBeNull();
    expect(summary.assisterPid).toBeNull();
    expect(summary.callahanThrowerPid).toBeNull();
  });
});
