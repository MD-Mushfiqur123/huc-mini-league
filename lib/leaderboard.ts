import { computeScore } from './scoring';
import { compareTiebreaker } from './tiebreakers';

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
  withScore.sort((a, b) => compareTiebreaker(
    { primary: a.score, female: a.gender === 'female', w: a.w, pp: a.pp, g: a.g, a: a.a, b: a.b },
    { primary: b.score, female: b.gender === 'female', w: b.w, pp: b.pp, g: b.g, a: b.a, b: b.b },
  ));
  return withScore.map((e, i) => ({ ...e, rank: i + 1 }));
}
