import type { PointTally } from './db';

export type PointInput = {
  scoring_team: 'green' | 'red';
  is_callahan: 0 | 1;
  participants_green: string[];
  participants_red: string[];
  tallies: Record<string, PointTally>;
  client_uuid: string;
};

export type ValidationResult = { ok: true } | { ok: false; error: string };

const TALLY_KEYS: (keyof PointTally)[] = ['g', 'a', 'b', 'ta', 'd', 'stl', 'c'];

export function validatePointInput(
  input: PointInput,
  rosterTeam: Map<string, 'green' | 'red'>,
): ValidationResult {
  if (!Array.isArray(input.participants_green) || input.participants_green.length < 5) {
    return { ok: false, error: 'participants_green must contain at least 5 player ids' };
  }
  if (!Array.isArray(input.participants_red) || input.participants_red.length < 5) {
    return { ok: false, error: 'participants_red must contain at least 5 player ids' };
  }

  const participants = new Set([...input.participants_green, ...input.participants_red]);

  for (const pid of input.participants_green) {
    const assignedTeam = rosterTeam.get(pid);
    if (assignedTeam !== undefined && assignedTeam !== 'green') {
      return { ok: false, error: `player ${pid} is not on the green roster for this match` };
    }
  }
  for (const pid of input.participants_red) {
    const assignedTeam = rosterTeam.get(pid);
    if (assignedTeam !== undefined && assignedTeam !== 'red') {
      return { ok: false, error: `player ${pid} is not on the red roster for this match` };
    }
  }

  let scorer: string | null = null;
  let assistTeam: 'green' | 'red' | null = null;

  for (const [pid, tally] of Object.entries(input.tallies)) {
    if (!participants.has(pid)) {
      return { ok: false, error: `tally player ${pid} not in participants` };
    }
    for (const k of TALLY_KEYS) {
      const v = tally[k];
      if (!Number.isInteger(v) || v < 0) {
        return { ok: false, error: `tally ${k} for ${pid} must be a non-negative integer` };
      }
    }
    if (tally.g > 1) {
      return { ok: false, error: `tally g for ${pid} must be 0 or 1 (exactly one goal per point)` };
    }
    if (tally.g === 1) {
      if (scorer !== null) {
        return { ok: false, error: 'exactly one goal per point (multiple scorers found)' };
      }
      scorer = pid;
    }
    if (tally.a === 1) {
      assistTeam = input.participants_green.includes(pid) ? 'green' : 'red';
    } else if (tally.a > 1) {
      return { ok: false, error: `tally a for ${pid} must be 0 or 1` };
    }
  }

  if (!scorer) {
    return { ok: false, error: 'exactly one goal required per point' };
  }

  const scorerTeam = input.participants_green.includes(scorer) ? 'green' : 'red';
  if (scorerTeam !== input.scoring_team) {
    return { ok: false, error: `scoring_team must match scorer team (scorer is on ${scorerTeam})` };
  }

  if (input.is_callahan === 1 && assistTeam !== null) {
    return { ok: false, error: 'Callahan must have no assist (a must be 0 for every player)' };
  }

  if (typeof input.client_uuid !== 'string' || input.client_uuid.length === 0) {
    return { ok: false, error: 'client_uuid required' };
  }

  return { ok: true };
}
