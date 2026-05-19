import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { getMatchday, updateMatchdayStatus, type Matchday } from '@/lib/db';

const VALID: ReadonlyArray<Matchday['status']> = ['upcoming', 'completed', 'postponed', 'cancelled'];

type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, { params }: Ctx) {
  if (!(await getSession())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  const matchdayId = Number(id);
  const matchday = getMatchday(matchdayId);
  if (!matchday) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const status = body.status as Matchday['status'];
  if (!VALID.includes(status)) {
    return NextResponse.json({ error: `Invalid status: ${status}` }, { status: 400 });
  }

  updateMatchdayStatus(matchdayId, status);
  return NextResponse.json({ ok: true });
}
