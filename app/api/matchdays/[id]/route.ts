import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { getMatchday, deleteMatchday } from '@/lib/db';

type Ctx = { params: Promise<{ id: string }> };

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  if (!(await getSession())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  const matchdayId = Number(id);
  const matchday = getMatchday(matchdayId);
  if (!matchday) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  deleteMatchday(matchdayId);
  return NextResponse.json({ ok: true });
}
