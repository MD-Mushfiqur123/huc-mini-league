import { computeMatchScore } from './scoring';
import type { Gender } from './leaderboard';
import { compareTiebreaker } from './tiebreakers';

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
  const greenWon = greenScore > redScore ? 1 : 0;
  const redWon   = redScore   > greenScore ? 1 : 0;
  const wonFor = (team: 'green' | 'red') => (team === 'green' ? greenWon : redWon);

  const scored = rows.map(r => ({
    row: r,
    score: computeMatchScore({
      g: r.g, a: r.a, b: r.b, ta: r.ta, d: r.d, stl: r.stl, c: r.c,
      team_score: r.team === 'green' ? greenScore : redScore,
      opp_score:  r.team === 'green' ? redScore   : greenScore,
    }),
  }));
  scored.sort((a, b) => compareTiebreaker(
    { primary: a.score, female: a.row.gender === 'female', w: wonFor(a.row.team), pp: a.row.pp, g: a.row.g, a: a.row.a, b: a.row.b },
    { primary: b.score, female: b.row.gender === 'female', w: wonFor(b.row.team), pp: b.row.pp, g: b.row.g, a: b.row.a, b: b.row.b },
  ));
  return scored[0].row;
}
