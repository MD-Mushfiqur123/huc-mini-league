import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { getActiveSeason, createMatchday } from '@/lib/db';

export async function POST(req: NextRequest) {
  if (!await getSession()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const season = getActiveSeason();
  if (!season) return NextResponse.json({ error: 'No active season' }, { status: 400 });

  const body = await req.json();
  const matchday = createMatchday({
    season_id: season.id,
    round_number: body.round_number,
    date: body.date,
    time: body.time || '17:00',
    venue: body.venue || 'Sân Hồ Tây',
    notes: body.notes || null,
  });
  return NextResponse.json(matchday);
}
