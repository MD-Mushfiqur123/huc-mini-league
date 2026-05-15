import { describe, it, expect } from 'vitest';
import { deriveMatchMvp, type MatchPlayerRow } from '../mvp';

function row(over: Partial<MatchPlayerRow>): MatchPlayerRow {
  return {
    player_id: 'x',
    gender: 'male',
    team: 'green',
    g: 0, a: 0, b: 0, ta: 0, d: 0, stl: 0, pp: 0,
    ...over,
  };
}

describe('deriveMatchMvp', () => {
  it('picks player with highest match score across both teams', () => {
    const mvp = deriveMatchMvp(
      [
        row({ player_id: 'green_top', team: 'green', g: 5, a: 3 }),
        row({ player_id: 'red_low',   team: 'red',   g: 1, a: 0 }),
      ],
      13, 5,
    );
    expect(mvp?.player_id).toBe('green_top');
  });

  it('tiebreaks by pp desc, then g, then a, then b, then female-first', () => {
    const mvp = deriveMatchMvp(
      [
        row({ player_id: 'm', team: 'green', g: 2, a: 1, pp: 10, gender: 'male' }),
        row({ player_id: 'f', team: 'green', g: 2, a: 1, pp: 10, gender: 'female' }),
      ],
      13, 5,
    );
    expect(mvp?.player_id).toBe('f');
  });

  it('returns null for empty input', () => {
    expect(deriveMatchMvp([], 0, 0)).toBeNull();
  });

  it('handles loss correctly (mvp may be on losing team)', () => {
    const mvp = deriveMatchMvp(
      [
        row({ player_id: 'losing_star', team: 'green', g: 8, a: 4 }),
        row({ player_id: 'winning_avg', team: 'red',   g: 2, a: 1 }),
      ],
      5, 13,
    );
    expect(mvp?.player_id).toBe('losing_star');
  });
});
