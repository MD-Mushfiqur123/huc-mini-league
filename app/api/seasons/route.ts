import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { createSeason } from '@/lib/db';

export async function POST(req: NextRequest) {
  if (!await getSession()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { number, total_rounds } = await req.json();
  const season = createSeason(number, total_rounds || 8);
  return NextResponse.json(season);
}
