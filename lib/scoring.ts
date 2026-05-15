export type StatRow = { g: number; a: number; b: number; d: number; t: number; stl: number; pd: number };
export type GameRow = { g: number; a: number; b: number; d: number; t: number; stl: number; teamPts: number; oppPts: number };

// Score = (PD / 2) + A + G + B − (T + D) / 2 − STL
export function computeScore(s: StatRow): number {
  return s.pd / 2 + s.a + s.g + s.b - (s.t + s.d) / 2 - s.stl;
}

// Per-game score
export function computeGameScore(g: GameRow): number {
  return (g.teamPts - g.oppPts) / 2 + g.a + g.g + g.b - (g.t + g.d) / 2 - g.stl;
}

export function formatScore(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

export const SCORE_FORMULA = '(PD ÷ 2) + A + G + B − (T + D) ÷ 2 − STL';
