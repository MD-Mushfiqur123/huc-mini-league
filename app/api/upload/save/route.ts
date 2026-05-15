import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { findPlayerByName, upsertPlayer, saveMatchResults } from '@/lib/db';

type CsvRow = { name: string; team: 'green' | 'red'; g: number; a: number; b: number; ta: number; d: number; stl: number; pp: number };

export async function POST(req: NextRequest) {
  if (!await getSession()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { match_id, green_score, red_score, rows } = await req.json();
  const gs = Number(green_score);
  const rs = Number(red_score);
  if (!Number.isFinite(gs) || !Number.isFinite(rs)) {
    return NextResponse.json({ error: 'Scores required' }, { status: 400 });
  }
  if (!Array.isArray(rows)) {
    return NextResponse.json({ error: 'rows must be an array' }, { status: 400 });
  }

  const resolved = (rows as CsvRow[]).map(r => {
    const existing = findPlayerByName(r.name);
    const player = existing ?? upsertPlayer({
      name: r.name, gender: 'male', role: 'HANDLER', number: null,
    });
    return {
      player_id: player.id,
      team: r.team,
      g: r.g, a: r.a, b: r.b, ta: r.ta, d: r.d, stl: r.stl, pp: r.pp,
    };
  });

  saveMatchResults(Number(match_id), gs, rs, resolved);
  return NextResponse.json({ ok: true });
}
