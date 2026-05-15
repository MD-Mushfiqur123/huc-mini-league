import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { findPlayerByName, upsertPlayer, saveMatchResults } from '@/lib/db';

type CsvRow = { name: string; team: 'green' | 'red'; g: number; a: number; b: number; ta: number; d: number; stl: number; pp: number };

export async function POST(req: NextRequest) {
  if (!await getSession()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { match_id, green_score, red_score, rows } = await req.json();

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

  saveMatchResults(Number(match_id), Number(green_score), Number(red_score), resolved);
  return NextResponse.json({ ok: true });
}
