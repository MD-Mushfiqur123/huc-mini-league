import { describe, it, expect } from 'vitest';
import { compareTiebreaker, type TiebreakerRow } from '../tiebreakers';

function row(over: Partial<TiebreakerRow>): TiebreakerRow {
  return { primary: 0, female: false, w: 0, pp: 0, gab: 0, taDrop: 0, name: '', ...over };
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

  it('falls through to combined G+A+B (gab) after PP', () => {
    const high = row({ primary: 5, w: 2, pp: 10, gab: 12 });
    const low  = row({ primary: 5, w: 2, pp: 10, gab: 4 });
    expect(compareTiebreaker(high, low)).toBeLessThan(0);
  });

  it('falls through to TA+Dr (taDrop) after gab — fewer turnovers (ASC)', () => {
    const clean  = row({ primary: 5, w: 1, pp: 1, gab: 3, taDrop: 0 });
    const sloppy = row({ primary: 5, w: 1, pp: 1, gab: 3, taDrop: 4 });
    expect(compareTiebreaker(clean, sloppy)).toBeLessThan(0);
    expect(compareTiebreaker(sloppy, clean)).toBeGreaterThan(0);
  });

  it('falls through to Vietnamese alphabetical name after taDrop (ASC)', () => {
    const an   = row({ primary: 5, name: 'An' });
    const binh = row({ primary: 5, name: 'Bình' });
    expect(compareTiebreaker(an, binh)).toBeLessThan(0);
    expect(compareTiebreaker(binh, an)).toBeGreaterThan(0);
  });

  it('uses Vietnamese collation for diacritics', () => {
    const dang  = row({ primary: 5, name: 'Đăng' });
    const dung  = row({ primary: 5, name: 'Dũng' });
    // 'D' before 'Đ' in Vietnamese ordering
    expect(compareTiebreaker(dung, dang)).toBeLessThan(0);
  });

  it('distinguishes tone-only name differences (no collation collapse)', () => {
    const linh   = row({ primary: 5, name: 'Linh' });
    const linhTilde = row({ primary: 5, name: 'Lĩnh' });
    expect(compareTiebreaker(linh, linhTilde)).not.toBe(0);
    expect(compareTiebreaker(linhTilde, linh)).not.toBe(0);
  });

  it('returns 0 only when every field including name is equal', () => {
    const same = row({ primary: 5, female: true, w: 1, pp: 1, gab: 3, taDrop: 1, name: 'Linh' });
    expect(compareTiebreaker(same, { ...same })).toBe(0);
  });

  it('skipKeys=["w"] ignores W difference, falls through to PP', () => {
    const a = row({ primary: 5, w: 0, pp: 20 });
    const b = row({ primary: 5, w: 99, pp: 5 });
    expect(compareTiebreaker(a, b, ['w'])).toBeLessThan(0);
  });

  it('skipKeys=["gab"] ignores combined G+A+B difference (primary-skip case for Top-G/A/B)', () => {
    const a = row({ primary: 5, gab: 0, taDrop: 0, name: 'A' });
    const b = row({ primary: 5, gab: 99, taDrop: 5, name: 'B' });
    // gab is skipped → taDrop ASC decides → a wins
    expect(compareTiebreaker(a, b, ['gab'])).toBeLessThan(0);
  });

  it('honors multiple skipKeys', () => {
    const a = row({ primary: 5, w: 0, pp: 0, gab: 99, taDrop: 1 });
    const b = row({ primary: 5, w: 99, pp: 99, gab: 0, taDrop: 1 });
    expect(compareTiebreaker(a, b, ['w', 'pp'])).toBeLessThan(0);
  });

  it('tail steps are never skipped — taDrop still decides when all rest is skipped', () => {
    const clean  = row({ primary: 5, w: 0, pp: 0, gab: 0, taDrop: 0, name: 'X' });
    const sloppy = row({ primary: 5, w: 99, pp: 99, gab: 99, taDrop: 9, name: 'Y' });
    expect(compareTiebreaker(clean, sloppy, ['w', 'pp', 'gab'])).toBeLessThan(0);
  });
});
