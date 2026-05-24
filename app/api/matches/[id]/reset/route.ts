import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { getMatch, resetMatch } from '@/lib/db';

export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!await getSession()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  const matchId = Number(id);
  if (!Number.isInteger(matchId) || matchId <= 0) {
    return NextResponse.json({ error: 'Invalid match id' }, { status: 400 });
  }
  const match = getMatch(matchId);
  if (!match) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  resetMatch(matchId);
  return NextResponse.json({ ok: true });
}
