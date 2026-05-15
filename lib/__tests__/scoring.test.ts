import { describe, it, expect } from 'vitest';
import { computeScore, computeMatchScore, formatScore, SCORE_FORMULA } from '../scoring';

describe('computeScore (season totals)', () => {
  it('applies formula: pd/2 + g + a + b - (ta+d)/2 - stl', () => {
    expect(computeScore({ pd: 10, g: 5, a: 3, b: 2, ta: 4, d: 2, stl: 1, c: 0 })).toBe(11);
  });

  it('returns zero for empty stats', () => {
    expect(computeScore({ pd: 0, g: 0, a: 0, b: 0, ta: 0, d: 0, stl: 0, c: 0 })).toBe(0);
  });

  it('handles negative pd', () => {
    expect(computeScore({ pd: -8, g: 2, a: 1, b: 0, ta: 2, d: 0, stl: 0, c: 0 })).toBe(-2);
  });

  it('produces fractional scores when ta+d is odd', () => {
    expect(computeScore({ pd: 4, g: 1, a: 0, b: 0, ta: 1, d: 0, stl: 0, c: 0 })).toBe(2.5);
  });

  it('adds 2 per Callahan', () => {
    expect(computeScore({ pd: 0, g: 1, a: 0, b: 0, ta: 0, d: 0, stl: 0, c: 1 })).toBe(3);
  });

  it('callahan contribution is +3 net (G+1 plus 2C)', () => {
    const noCallahan = computeScore({ pd: 0, g: 0, a: 0, b: 0, ta: 0, d: 0, stl: 0, c: 0 });
    const oneCallahan = computeScore({ pd: 0, g: 1, a: 0, b: 0, ta: 0, d: 0, stl: 0, c: 1 });
    expect(oneCallahan - noCallahan).toBe(3);
  });
});

describe('computeMatchScore', () => {
  it('uses team_score - opp_score for pd', () => {
    expect(computeMatchScore({
      team_score: 13, opp_score: 5,
      g: 3, a: 2, b: 1, ta: 2, d: 0, stl: 0, c: 0,
    })).toBe(9);
  });

  it('handles loss (negative pd)', () => {
    expect(computeMatchScore({
      team_score: 5, opp_score: 13,
      g: 2, a: 1, b: 0, ta: 1, d: 0, stl: 0, c: 0,
    })).toBe(-1.5);
  });

  it('returns zero score with zero stats and tied score', () => {
    expect(computeMatchScore({
      team_score: 8, opp_score: 8,
      g: 0, a: 0, b: 0, ta: 0, d: 0, stl: 0, c: 0,
    })).toBe(0);
  });

  it('includes 2C in match score', () => {
    expect(computeMatchScore({
      team_score: 13, opp_score: 5,
      g: 3, a: 2, b: 1, ta: 2, d: 0, stl: 0, c: 1,
    })).toBe(11);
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

describe('SCORE_FORMULA', () => {
  it('mentions 2C', () => {
    expect(SCORE_FORMULA).toContain('2C');
  });
});
