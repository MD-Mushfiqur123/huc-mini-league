import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { getMatch } from '@/lib/db';
import { popLastPoint } from '@/lib/points';

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!await getSession()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  const matchId = Number(id);
  const match = getMatch(matchId);
  if (!match) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const result = popLastPoint(matchId);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 409 });
  }
  return NextResponse.json({ ok: true, removed_point_number: result.removed_point_number });
}
