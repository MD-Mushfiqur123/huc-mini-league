import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { getMatch, setRoster, getRoster } from '@/lib/db';

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!await getSession()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  const matchId = Number(id);
  const match = getMatch(matchId);
  if (!match) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json({ match, roster: getRoster(matchId) });
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!await getSession()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  const matchId = Number(id);
  const match = getMatch(matchId);
  if (!match) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  if (match.status === 'completed') return NextResponse.json({ error: 'Match completed — edit via results endpoint' }, { status: 400 });

  const body = await req.json();
  if (!Array.isArray(body.rows)) {
    return NextResponse.json({ error: 'rows must be an array' }, { status: 400 });
  }
  const rows = (body.rows as { player_id: string; team: string }[])
    .filter(r => r.team === 'green' || r.team === 'red')
    .map(r => ({ player_id: r.player_id, team: r.team as 'green' | 'red' }));

  setRoster(matchId, rows);
  return NextResponse.json({ ok: true });
}
