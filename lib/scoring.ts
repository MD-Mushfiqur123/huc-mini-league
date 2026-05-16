export type StatRow = { g: number; a: number; b: number; ta: number; d: number; stl: number; c: number; pd: number };
export type MatchStatRow = { g: number; a: number; b: number; ta: number; d: number; stl: number; c: number; team_score: number; opp_score: number };

export function computeScore(s: StatRow): number {
  return s.pd / 2 + s.g + s.a + s.b - (s.ta + s.d) / 2 - s.stl + 2 * s.c;
}

export function computeMatchScore(s: MatchStatRow): number {
  return (s.team_score - s.opp_score) / 2 + s.g + s.a + s.b - (s.ta + s.d) / 2 - s.stl + 2 * s.c;
}

export function formatScore(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

export const SCORE_FORMULA = '(PD ÷ 2) + G + A + B − (TA + D) ÷ 2 − STL + 2C';
