import { computeMatchScore } from './scoring';
import type { Gender } from './leaderboard';

export type MatchPlayerRow = {
  player_id: string;
  gender: Gender;
  team: 'green' | 'red';
  g: number; a: number; b: number; ta: number; d: number; stl: number; c: number; pp: number;
};

export function deriveMatchMvp(
  rows: MatchPlayerRow[],
  greenScore: number,
  redScore: number,
): MatchPlayerRow | null {
  if (rows.length === 0) return null;
  const scored = rows.map(r => ({
    row: r,
    score: computeMatchScore({
      g: r.g, a: r.a, b: r.b, ta: r.ta, d: r.d, stl: r.stl, c: r.c,
      team_score: r.team === 'green' ? greenScore : redScore,
      opp_score:  r.team === 'green' ? redScore   : greenScore,
    }),
  }));
  scored.sort((a, b) => {
    if (b.score   !== a.score)   return b.score   - a.score;
    if (b.row.pp  !== a.row.pp)  return b.row.pp  - a.row.pp;
    if (a.row.gender !== b.row.gender) return a.row.gender === 'female' ? -1 : 1;
    if (b.row.g   !== a.row.g)   return b.row.g   - a.row.g;
    if (b.row.a   !== a.row.a)   return b.row.a   - a.row.a;
    if (b.row.b   !== a.row.b)   return b.row.b   - a.row.b;
    return 0;
  });
  return scored[0].row;
}
