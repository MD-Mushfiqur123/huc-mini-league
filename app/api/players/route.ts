import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { getAllPlayers, upsertPlayer } from '@/lib/db';

export async function GET() {
  const players = getAllPlayers();
  return NextResponse.json(players);
}

export async function POST(req: NextRequest) {
  if (!await getSession()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await req.json();
  const player = upsertPlayer({ name: body.name, role: body.role || 'HANDLER', number: body.number ?? null, status: body.status || 'active' });
  return NextResponse.json(player);
}
