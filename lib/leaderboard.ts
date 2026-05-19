import { computeScore } from './scoring';

export type Gender = 'male' | 'female';

export type LeaderboardEntry = {
  player_id: string;
  name: string;
  gender: Gender;
  role: string;
  number: number | null;
  matches_played: number;
  pp: number;
  g: number;
  a: number;
  b: number;
  ta: number;
  d: number;
  stl: number;
  c: number;
  pd: number;
  apps_green: number;
  apps_red: number;
  w: number;
  l: number;
  score?: number;
};

export type RankedEntry = LeaderboardEntry & { score: number; rank: number };

export function sortLeaderboard(entries: LeaderboardEntry[]): RankedEntry[] {
  const withScore = entries.map(e => ({ ...e, score: computeScore(e) }));
  withScore.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.pp    !== a.pp)    return b.pp    - a.pp;
    if (b.g     !== a.g)     return b.g     - a.g;
    if (b.a     !== a.a)     return b.a     - a.a;
    if (b.b     !== a.b)     return b.b     - a.b;
    return genderRank(a.gender) - genderRank(b.gender);
  });
  return withScore.map((e, i) => ({ ...e, rank: i + 1 }));
}

function genderRank(g: Gender): number {
  return g === 'female' ? 0 : 1;
}
