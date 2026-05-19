import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { archiveSeason } from '@/lib/db';

type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, { params }: Ctx) {
  if (!(await getSession())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const kingId = typeof body.kingId === 'string' && body.kingId.length > 0 ? body.kingId : null;
  const queenId = typeof body.queenId === 'string' && body.queenId.length > 0 ? body.queenId : null;
  try {
    archiveSeason(Number(id), kingId, queenId);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Unknown error' }, { status: 400 });
  }
}
