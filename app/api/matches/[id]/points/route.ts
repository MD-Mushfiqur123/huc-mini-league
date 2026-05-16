import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { getMatch } from '@/lib/db';
import { listPoints, appendPoint, type PointInput } from '@/lib/points';

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!await getSession()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  const matchId = Number(id);
  const match = getMatch(matchId);
  if (!match) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json({ points: listPoints(matchId) });
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!await getSession()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  const matchId = Number(id);
  const match = getMatch(matchId);
  if (!match) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const body = await req.json() as PointInput;
  const result = appendPoint(matchId, body);
  if (!result.ok) {
    return NextResponse.json({ error: 'validation', details: result.error }, { status: 422 });
  }
  if (result.duplicate) {
    return NextResponse.json(
      { error: 'duplicate', existing_point_number: result.point_number },
      { status: 409 },
    );
  }
  return NextResponse.json({ ok: true, point_number: result.point_number });
}
