import { describe, it, expect } from 'vitest';
import { compareTiebreaker, type TiebreakerRow } from '../tiebreakers';

function row(over: Partial<TiebreakerRow>): TiebreakerRow {
  return { primary: 0, female: false, w: 0, pp: 0, g: 0, a: 0, b: 0, ...over };
}

describe('compareTiebreaker', () => {
  it('primary desc wins', () => {
    expect(compareTiebreaker(row({ primary: 10 }), row({ primary: 5 }))).toBeLessThan(0);
    expect(compareTiebreaker(row({ primary: 5 }), row({ primary: 10 }))).toBeGreaterThan(0);
  });

  it('primary tie → female-first', () => {
    const f = row({ primary: 5, female: true });
    const m = row({ primary: 5, female: false });
    expect(compareTiebreaker(f, m)).toBeLessThan(0);
    expect(compareTiebreaker(m, f)).toBeGreaterThan(0);
  });

  it('primary + gender tie → W desc', () => {
    const winner = row({ primary: 5, female: true, w: 3 });
    const loser  = row({ primary: 5, female: true, w: 1 });
    expect(compareTiebreaker(winner, loser)).toBeLessThan(0);
  });

  it('walks through PP after W', () => {
    const high = row({ primary: 5, w: 2, pp: 20 });
    const low  = row({ primary: 5, w: 2, pp: 5 });
    expect(compareTiebreaker(high, low)).toBeLessThan(0);
  });

  it('walks G → A → B at the end', () => {
    const a = row({ primary: 1, w: 1, pp: 1, g: 5, a: 2, b: 1 });
    const b = row({ primary: 1, w: 1, pp: 1, g: 3, a: 4, b: 1 });
    expect(compareTiebreaker(a, b)).toBeLessThan(0); // g wins

    const c = row({ primary: 1, w: 1, pp: 1, g: 3, a: 5, b: 1 });
    const d = row({ primary: 1, w: 1, pp: 1, g: 3, a: 2, b: 5 });
    expect(compareTiebreaker(c, d)).toBeLessThan(0); // a wins

    const e = row({ primary: 1, w: 1, pp: 1, g: 3, a: 2, b: 5 });
    const f = row({ primary: 1, w: 1, pp: 1, g: 3, a: 2, b: 1 });
    expect(compareTiebreaker(e, f)).toBeLessThan(0); // b wins
  });

  it('returns 0 when all fields equal', () => {
    const same = row({ primary: 5, female: true, w: 1, pp: 1, g: 1, a: 1, b: 1 });
    expect(compareTiebreaker(same, { ...same })).toBe(0);
  });

  it('skipKeys=["w"] ignores W difference, falls through to PP', () => {
    const a = row({ primary: 5, w: 0, pp: 20 });
    const b = row({ primary: 5, w: 99, pp: 5 });
    expect(compareTiebreaker(a, b, ['w'])).toBeLessThan(0); // PP wins; W ignored
  });

  it('skipKeys=["g"] ignores G difference (primary-skip case)', () => {
    const a = row({ primary: 5, g: 0, a: 10 });
    const b = row({ primary: 5, g: 99, a: 1 });
    expect(compareTiebreaker(a, b, ['g'])).toBeLessThan(0); // A wins; G ignored
  });

  it('honors multiple skipKeys', () => {
    const a = row({ primary: 5, w: 0, pp: 0, g: 99, a: 10 });
    const b = row({ primary: 5, w: 99, pp: 99, g: 0, a: 1 });
    expect(compareTiebreaker(a, b, ['w', 'pp'])).toBeLessThan(0); // G wins
  });
});
