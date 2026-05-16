import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { getMatch } from '@/lib/db';
import { editPoint, type PointInput } from '@/lib/points';

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; pointNumber: string }> },
) {
  if (!await getSession()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id, pointNumber } = await params;
  const matchId = Number(id);
  const pn = Number(pointNumber);
  const match = getMatch(matchId);
  if (!match) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  if (!Number.isFinite(pn) || pn < 1) {
    return NextResponse.json({ error: 'invalid point_number' }, { status: 400 });
  }

  const body = await req.json() as PointInput;
  const result = editPoint(matchId, pn, body);
  if (!result.ok) {
    return NextResponse.json({ error: 'validation', details: result.error }, { status: 422 });
  }
  return NextResponse.json({ ok: true });
}
