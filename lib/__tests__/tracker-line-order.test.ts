import { describe, it, expect } from 'vitest';
import { sortByName, swapAtSlot } from '@/lib/tracker-line-order';

type Player = { player_id: string; name: string };

const roster: Player[] = [
  { player_id: 'p1', name: 'Tuất' },
  { player_id: 'p2', name: 'Billy' },
  { player_id: 'p3', name: 'Khôi' },
  { player_id: 'p4', name: 'Đức' },
  { player_id: 'p5', name: 'Anh' },
];

describe('sortByName', () => {
  it('sorts Vietnamese diacritic names with locale collation', () => {
    const ids = sortByName(['p1', 'p2', 'p3', 'p4', 'p5'], roster);
    expect(ids).toEqual(['p5', 'p2', 'p4', 'p3', 'p1']);
  });

  it('returns a new array (immutable input)', () => {
    const input = ['p1', 'p2'];
    const out = sortByName(input, roster);
    expect(out).not.toBe(input);
  });
});

describe('swapAtSlot', () => {
  it('replaces the targeted pid at the same index', () => {
    const line = ['p2', 'p3', 'p1'];
    expect(swapAtSlot(line, 'p3', 'p4')).toEqual(['p2', 'p4', 'p1']);
  });

  it('is a no-op when the outgoing pid is not in the line', () => {
    const line = ['p2', 'p3', 'p1'];
    expect(swapAtSlot(line, 'p9', 'p4')).toEqual(['p2', 'p3', 'p1']);
  });

  it('returns a new array (immutable input)', () => {
    const line = ['p2', 'p3', 'p1'];
    const out = swapAtSlot(line, 'p3', 'p4');
    expect(out).not.toBe(line);
  });
});
