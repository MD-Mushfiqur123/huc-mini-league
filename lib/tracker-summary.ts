type Tally = { g: number; a: number; b: number; ta: number; d: number; stl: number; c: number };

export type PointSummaryInput = {
  scoring_team: 'green' | 'red';
  is_callahan: 0 | 1;
  participants_green: string[];
  participants_red: string[];
  tallies: Record<string, Tally>;
};

export type PointSummary = {
  scorerPid: string | null;
  assisterPid: string | null;
  callahanThrowerPid: string | null;
};

export function derivePointSummary(point: PointSummaryInput): PointSummary {
  let scorerPid: string | null = null;
  let assisterPid: string | null = null;
  for (const [pid, t] of Object.entries(point.tallies)) {
    if (t.g === 1) scorerPid = pid;
    if (t.a === 1) assisterPid = pid;
  }

  let callahanThrowerPid: string | null = null;
  if (point.is_callahan === 1) {
    const opposingParticipants =
      point.scoring_team === 'green' ? point.participants_red : point.participants_green;
    for (const [pid, t] of Object.entries(point.tallies)) {
      if (t.ta > 0 && opposingParticipants.includes(pid)) {
        callahanThrowerPid = pid;
        break;
      }
    }
  }

  return { scorerPid, assisterPid, callahanThrowerPid };
}
