import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { getMatch, saveMatchResults } from '@/lib/db';

type StatRow = {
  player_id: string;
  team: 'green' | 'red';
  g: number; a: number; b: number; ta: number; d: number; stl: number; pp: number;
};

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!await getSession()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  const matchId = Number(id);
  const match = getMatch(matchId);
  if (!match) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const body = await req.json();
  const greenScore = Number(body.green_score);
  const redScore   = Number(body.red_score);
  if (!Number.isFinite(greenScore) || !Number.isFinite(redScore)) {
    return NextResponse.json({ error: 'Scores required' }, { status: 400 });
  }

  const rows = (body.rows as StatRow[]).map(r => ({
    player_id: r.player_id,
    team: r.team,
    g: Number(r.g) || 0,
    a: Number(r.a) || 0,
    b: Number(r.b) || 0,
    ta: Number(r.ta) || 0,
    d: Number(r.d) || 0,
    stl: Number(r.stl) || 0,
    pp: Number(r.pp) || 0,
  }));

  saveMatchResults(matchId, greenScore, redScore, rows);
  return NextResponse.json({ ok: true });
}
