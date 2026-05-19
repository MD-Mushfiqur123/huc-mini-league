import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { activateSeason } from '@/lib/db';

type Ctx = { params: Promise<{ id: string }> };

export async function POST(_req: NextRequest, { params }: Ctx) {
  if (!(await getSession())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  try {
    const season = activateSeason(Number(id));
    return NextResponse.json(season);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    // Matches "Another season (id=N) is already active" from lib/db.ts activateSeason
    const status = /is already active$/i.test(message) ? 409 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
