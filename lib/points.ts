import { getDb, getRosterTeamMap, emptyTally } from './db';
import type { PointTally, PointEventRow } from './db';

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
    if (rosterTeam.size > 0 && assignedTeam !== 'green') {
      return { ok: false, error: `player ${pid} is not on the green roster for this match` };
    }
  }
  for (const pid of input.participants_red) {
    const assignedTeam = rosterTeam.get(pid);
    if (rosterTeam.size > 0 && assignedTeam !== 'red') {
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

export type AppendResult =
  | { ok: true; point_number: number; duplicate: boolean }
  | { ok: false; error: string };

export function appendPoint(matchId: number, input: PointInput): AppendResult {
  const db = getDb();
  const rosterTeam = getRosterTeamMap(matchId);
  const v = validatePointInput(input, rosterTeam);
  if (!v.ok) return { ok: false, error: v.error };

  return db.transaction((): AppendResult => {
    const existing = db.prepare(
      'SELECT point_number FROM point_events WHERE match_id = ? AND client_uuid = ?'
    ).get(matchId, input.client_uuid) as { point_number: number } | undefined;
    if (existing) {
      return { ok: true, point_number: existing.point_number, duplicate: true };
    }

    const maxRow = db.prepare(
      'SELECT COALESCE(MAX(point_number), 0) AS n FROM point_events WHERE match_id = ?'
    ).get(matchId) as { n: number };
    const pointNumber = maxRow.n + 1;

    db.prepare(`
      INSERT INTO point_events (
        match_id, point_number, scoring_team, is_callahan,
        participants_green_json, participants_red_json, tallies_json,
        client_uuid
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      matchId,
      pointNumber,
      input.scoring_team,
      input.is_callahan,
      JSON.stringify(input.participants_green),
      JSON.stringify(input.participants_red),
      JSON.stringify(input.tallies),
      input.client_uuid,
    );

    db.prepare('UPDATE matches SET has_point_log = 1 WHERE id = ?').run(matchId);
    recomputeMatch(matchId);

    return { ok: true, point_number: pointNumber, duplicate: false };
  })();
}

export function recomputeMatch(matchId: number): void {
  const db = getDb();
  const match = db.prepare('SELECT id, has_point_log FROM matches WHERE id = ?').get(matchId) as { id: number; has_point_log: number } | undefined;
  if (!match || match.has_point_log === 0) return;

  const rosterTeam = getRosterTeamMap(matchId);
  const events = db.prepare(`
    SELECT scoring_team, is_callahan, participants_green_json, participants_red_json, tallies_json
    FROM point_events WHERE match_id = ? ORDER BY point_number
  `).all(matchId) as Array<{
    scoring_team: 'green' | 'red';
    is_callahan: number;
    participants_green_json: string;
    participants_red_json: string;
    tallies_json: string;
  }>;

  const agg: Record<string, PointTally & { pp: number; team: 'green' | 'red' }> = {};

  function ensure(pid: string, team: 'green' | 'red') {
    if (!agg[pid]) agg[pid] = { ...emptyTally(), pp: 0, team };
    return agg[pid];
  }

  let greenScore = 0;
  let redScore = 0;

  for (const e of events) {
    const greens  = JSON.parse(e.participants_green_json) as string[];
    const reds    = JSON.parse(e.participants_red_json)   as string[];
    const tallies = JSON.parse(e.tallies_json)            as Record<string, PointTally>;

    for (const pid of greens) ensure(pid, 'green').pp += 1;
    for (const pid of reds)   ensure(pid, 'red').pp   += 1;

    for (const [pid, t] of Object.entries(tallies)) {
      const team = rosterTeam.get(pid) ?? (greens.includes(pid) ? 'green' : 'red');
      const row = ensure(pid, team);
      row.g   += t.g;
      row.a   += t.a;
      row.b   += t.b;
      row.ta  += t.ta;
      row.d   += t.d;
      row.stl += t.stl;
      row.c   += t.c;
    }

    if (e.scoring_team === 'green') greenScore += 1; else redScore += 1;
  }

  db.prepare('UPDATE player_match SET g=0, a=0, b=0, ta=0, d=0, stl=0, c=0, pp=0 WHERE match_id = ?').run(matchId);
  const upsert = db.prepare(`
    INSERT INTO player_match (match_id, player_id, team, g, a, b, ta, d, stl, c, pp)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(match_id, player_id) DO UPDATE SET
      team=excluded.team,
      g=excluded.g, a=excluded.a, b=excluded.b,
      ta=excluded.ta, d=excluded.d, stl=excluded.stl,
      c=excluded.c, pp=excluded.pp
  `);
  for (const [pid, r] of Object.entries(agg)) {
    upsert.run(matchId, pid, r.team, r.g, r.a, r.b, r.ta, r.d, r.stl, r.c, r.pp);
  }

  db.prepare('UPDATE matches SET green_score = ?, red_score = ? WHERE id = ?').run(greenScore, redScore, matchId);
}

export type EditResult = { ok: true } | { ok: false; error: string };

export function editPoint(matchId: number, pointNumber: number, input: PointInput): EditResult {
  const db = getDb();
  const rosterTeam = getRosterTeamMap(matchId);
  const v = validatePointInput(input, rosterTeam);
  if (!v.ok) return { ok: false, error: v.error };

  return db.transaction((): EditResult => {
    const existing = db.prepare(
      'SELECT id FROM point_events WHERE match_id = ? AND point_number = ?'
    ).get(matchId, pointNumber) as { id: number } | undefined;
    if (!existing) return { ok: false, error: 'point not found' };

    db.prepare(`
      UPDATE point_events SET
        scoring_team = ?, is_callahan = ?,
        participants_green_json = ?, participants_red_json = ?,
        tallies_json = ?
      WHERE id = ?
    `).run(
      input.scoring_team,
      input.is_callahan,
      JSON.stringify(input.participants_green),
      JSON.stringify(input.participants_red),
      JSON.stringify(input.tallies),
      existing.id,
    );
    recomputeMatch(matchId);
    return { ok: true };
  })();
}

export type PopResult =
  | { ok: true; removed_point_number: number }
  | { ok: false; error: string };

export function popLastPoint(matchId: number): PopResult {
  const db = getDb();
  return db.transaction((): PopResult => {
    const last = db.prepare(
      'SELECT point_number FROM point_events WHERE match_id = ? ORDER BY point_number DESC LIMIT 1'
    ).get(matchId) as { point_number: number } | undefined;
    if (!last) return { ok: false, error: 'no points to pop' };

    db.prepare('DELETE FROM point_events WHERE match_id = ? AND point_number = ?')
      .run(matchId, last.point_number);
    recomputeMatch(matchId);
    return { ok: true, removed_point_number: last.point_number };
  })();
}

export function listPoints(matchId: number): PointEventRow[] {
  const rows = getDb().prepare(`
    SELECT id, match_id, point_number, scoring_team, is_callahan,
           participants_green_json, participants_red_json, tallies_json,
           client_uuid, created_at
    FROM point_events
    WHERE match_id = ?
    ORDER BY point_number
  `).all(matchId) as Array<{
    id: number; match_id: number; point_number: number;
    scoring_team: 'green' | 'red'; is_callahan: number;
    participants_green_json: string; participants_red_json: string; tallies_json: string;
    client_uuid: string; created_at: string;
  }>;
  return rows.map(r => ({
    id: r.id,
    match_id: r.match_id,
    point_number: r.point_number,
    scoring_team: r.scoring_team,
    is_callahan: r.is_callahan === 1 ? 1 : 0,
    participants_green: JSON.parse(r.participants_green_json) as string[],
    participants_red:   JSON.parse(r.participants_red_json)   as string[],
    tallies: JSON.parse(r.tallies_json) as Record<string, PointTally>,
    client_uuid: r.client_uuid,
    created_at: r.created_at,
  }));
}
