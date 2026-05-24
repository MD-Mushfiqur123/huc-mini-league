import { describe, it, expect } from 'vitest';
import { sortLeaderboard, type LeaderboardEntry } from '../leaderboard';

function row(over: Partial<LeaderboardEntry>): LeaderboardEntry {
  return {
    player_id: 'x',
    name: 'X',
    gender: 'male',
    role: 'HANDLER',
    number: null,
    matches_played: 0,
    pp: 0, g: 0, a: 0, b: 0, ta: 0, d: 0, stl: 0, c: 0,
    pd: 0, apps_green: 0, apps_red: 0, w: 0, l: 0,
    ...over,
  };
}

describe('sortLeaderboard', () => {
  it('sorts by computed score desc', () => {
    const sorted = sortLeaderboard([
      row({ player_id: 'low',  pd: 0, g: 1 }),
      row({ player_id: 'high', pd: 10, g: 5 }),
    ]);
    expect(sorted.map(r => r.player_id)).toEqual(['high', 'low']);
  });

  it('tied score breaks on pp desc', () => {
    const sorted = sortLeaderboard([
      row({ player_id: 'low_pp',  pd: 4, g: 2, pp: 5 }),
      row({ player_id: 'high_pp', pd: 4, g: 2, pp: 20 }),
    ]);
    expect(sorted[0].player_id).toBe('high_pp');
  });

  it('tied score+pp breaks on combined G+A+B sum desc', () => {
    // low_gab:  Score = 0 + 2 + 0 + 0 − (4+0)/2 = 0; gab = 2
    // high_gab: Score = 0 + 6 + 0 + 0 − (12+0)/2 = 0; gab = 6
    const sorted = sortLeaderboard([
      row({ player_id: 'low_gab',  pd: 0, g: 2, ta: 4,  pp: 5 }),
      row({ player_id: 'high_gab', pd: 0, g: 6, ta: 12, pp: 5 }),
    ]);
    expect(sorted[0].player_id).toBe('high_gab');
  });

  it('combined G+A+B sum decides between two players with different totals', () => {
    // b_winner gab = 2+2+5 = 9; b_loser gab = 2+2+1 = 5. Higher wins.
    const sorted = sortLeaderboard([
      row({ player_id: 'b_winner', g: 2, a: 2, b: 5, pp: 5 }),
      row({ player_id: 'b_loser',  g: 2, a: 2, b: 1, pp: 5 }),
    ]);
    expect(sorted[0].player_id).toBe('b_winner');
  });

  it('tied through G+A+B breaks on fewer TA+Dr (ASC, cleaner play wins)', () => {
    // clean:  Score = 0 + 2+1+0 − (0+0)/2 − 0 + 0*2 = 3; gab = 3; taDrop = 0
    // sloppy: Score = 0 + 2+1+0 − (2+2)/2 − 0 + 1*2 = 3; gab = 3; taDrop = 4
    const sorted = sortLeaderboard([
      row({ player_id: 'sloppy', g: 2, a: 1, b: 0, ta: 2, d: 2, c: 1 }),
      row({ player_id: 'clean',  g: 2, a: 1, b: 0, ta: 0, d: 0, c: 0 }),
    ]);
    expect(sorted[0].player_id).toBe('clean');
  });

  it('tied through blocks: female ranks above male', () => {
    const sorted = sortLeaderboard([
      row({ player_id: 'm', gender: 'male' }),
      row({ player_id: 'f', gender: 'female' }),
    ]);
    expect(sorted[0].player_id).toBe('f');
  });

  it('attaches score field on each entry', () => {
    const sorted = sortLeaderboard([row({ pd: 10, g: 3 })]);
    expect(sorted[0].score).toBe(8);
  });

  it('callahan adds 2 to score', () => {
    const sorted = sortLeaderboard([
      row({ player_id: 'no_c', pd: 0, g: 1, c: 0 }),
      row({ player_id: 'one_c', pd: 0, g: 1, c: 1 }),
    ]);
    expect(sorted[0].player_id).toBe('one_c');
    expect(sorted[0].score).toBe(3);
  });

  it('tied on score: female outranks male even when male has higher PP', () => {
    const sorted = sortLeaderboard([
      row({ player_id: 'm_high_pp', gender: 'male',   pd: 0, g: 5, pp: 99 }),
      row({ player_id: 'f_low_pp',  gender: 'female', pd: 0, g: 5, pp: 0 }),
    ]);
    expect(sorted[0].player_id).toBe('f_low_pp');
  });

  it('tied through score+gender: W desc breaks before PP', () => {
    const sorted = sortLeaderboard([
      row({ player_id: 'fewer_w', gender: 'female', pd: 0, g: 2, w: 1, pp: 99 }),
      row({ player_id: 'more_w',  gender: 'female', pd: 0, g: 2, w: 5, pp: 0  }),
    ]);
    expect(sorted[0].player_id).toBe('more_w');
  });
});
