import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { getActiveSeason, createMatchdayWithMatches } from '@/lib/db';

export async function POST(req: NextRequest) {
  if (!await getSession()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const season = getActiveSeason();
  if (!season) return NextResponse.json({ error: 'No active season' }, { status: 400 });

  const matchCount = Math.max(1, Number(body.match_count ?? 2));

  const result = createMatchdayWithMatches({
    season_id: season.id,
    round_number: Number(body.round_number),
    date: String(body.date),
    time: String(body.time ?? '17:00'),
    venue: String(body.venue ?? 'Sân Hồ Tây'),
    notes: body.notes ?? null,
  }, matchCount);

  return NextResponse.json(result);
}
