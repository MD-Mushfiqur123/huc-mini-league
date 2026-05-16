import { describe, it, expect } from 'vitest';
import { deriveMatchMvp, type MatchPlayerRow } from '../mvp';

function row(over: Partial<MatchPlayerRow>): MatchPlayerRow {
  return {
    player_id: 'x',
    gender: 'male',
    team: 'green',
    g: 0, a: 0, b: 0, ta: 0, d: 0, stl: 0, c: 0, pp: 0,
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

  it('Callahan boosts MVP candidate by +3 net (G + 2C)', () => {
    const mvp = deriveMatchMvp(
      [
        row({ player_id: 'callahan_hero', team: 'green', g: 1, c: 1 }),
        row({ player_id: 'three_goals',   team: 'green', g: 3, c: 0 }),
      ],
      13, 5,
    );
    // callahan_hero: 4 (pd/2) + 1 (g) + 2 (2c) = 7
    // three_goals:   4 (pd/2) + 3 (g)        = 7
    // tie on score → tiebreak by pp (both 0) → g desc → three_goals
    expect(mvp?.player_id).toBe('three_goals');

    const mvp2 = deriveMatchMvp(
      [
        row({ player_id: 'callahan_hero', team: 'green', g: 1, c: 1, pp: 10 }),
        row({ player_id: 'two_goals',     team: 'green', g: 2, c: 0, pp: 10 }),
      ],
      13, 5,
    );
    // callahan_hero: 4 + 1 + 2 = 7
    // two_goals:     4 + 2     = 6
    expect(mvp2?.player_id).toBe('callahan_hero');
  });
});
