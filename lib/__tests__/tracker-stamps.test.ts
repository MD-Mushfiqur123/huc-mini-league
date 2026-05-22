import { describe, it, expect } from 'vitest';
import {
  applyTap,
  applyStamps,
  buildPairedStamps,
  type Tally,
  type StampEvent,
} from '@/lib/tracker-stamps';

const emptyTallies = (): Record<string, Tally> => ({});

describe('applyTap', () => {
  it('increments a stat for a player', () => {
    const next = applyTap(emptyTallies(), 'p1', 'g', +1);
    expect(next.p1).toEqual({ g: 1, a: 0, b: 0, ta: 0, d: 0, stl: 0, c: 0 });
  });

  it('decrements and floors at zero', () => {
    const start = applyTap(emptyTallies(), 'p1', 'g', +1);
    const next = applyTap(start, 'p1', 'g', -1);
    expect(next.p1).toBeUndefined();
  });

  it('does not floor unrelated stats when one stat zeros out', () => {
    const start = { p1: { g: 1, a: 1, b: 0, ta: 0, d: 0, stl: 0, c: 0 } };
    const next = applyTap(start, 'p1', 'g', -1);
    expect(next.p1).toEqual({ g: 0, a: 1, b: 0, ta: 0, d: 0, stl: 0, c: 0 });
  });
});

describe('applyStamps', () => {
  it('applies multiple +1 stamps atomically', () => {
    const events: StampEvent[] = [
      { pid: 'p1', key: 'g' },
      { pid: 'p2', key: 'a' },
    ];
    const next = applyStamps(emptyTallies(), events, +1);
    expect(next.p1.g).toBe(1);
    expect(next.p2.a).toBe(1);
  });

  it('applies multiple -1 stamps atomically', () => {
    const start = applyStamps(emptyTallies(), [
      { pid: 'p1', key: 'g' },
      { pid: 'p2', key: 'a' },
    ], +1);
    const next = applyStamps(start, [
      { pid: 'p1', key: 'g' },
      { pid: 'p2', key: 'a' },
    ], -1);
    expect(next).toEqual({});
  });
});

describe('buildPairedStamps', () => {
  it('returns [G] for a no-assist goal', () => {
    const stamps = buildPairedStamps({
      scorer: 'p1', assist: null, callahan: false, callahanThrower: null,
    });
    expect(stamps).toEqual([{ pid: 'p1', key: 'g' }]);
  });

  it('returns [G, A] for an assisted goal', () => {
    const stamps = buildPairedStamps({
      scorer: 'p1', assist: 'p2', callahan: false, callahanThrower: null,
    });
    expect(stamps).toEqual([
      { pid: 'p1', key: 'g' },
      { pid: 'p2', key: 'a' },
    ]);
  });

  it('returns [G, C, TA] for a Callahan', () => {
    const stamps = buildPairedStamps({
      scorer: 'p1', assist: null, callahan: true, callahanThrower: 'p3',
    });
    expect(stamps).toEqual([
      { pid: 'p1', key: 'g' },
      { pid: 'p1', key: 'c' },
      { pid: 'p3', key: 'ta' },
    ]);
  });

  it('throws if callahan=true and thrower=null', () => {
    expect(() => buildPairedStamps({
      scorer: 'p1', assist: null, callahan: true, callahanThrower: null,
    })).toThrow();
  });
});
