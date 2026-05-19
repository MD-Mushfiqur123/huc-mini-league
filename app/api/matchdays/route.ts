import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { getActiveSeason, createMatchdayWithMatches } from '@/lib/db';

export async function POST(req: NextRequest) {
  if (!(await getSession())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const season = getActiveSeason();
  if (!season) return NextResponse.json({ error: 'No active season' }, { status: 400 });

  const weekNumber = Number(body.week_number);
  if (!Number.isFinite(weekNumber)) {
    return NextResponse.json({ error: 'week_number required' }, { status: 400 });
  }

  try {
    const result = createMatchdayWithMatches({
      season_id: season.id,
      week_number: weekNumber,
      date: String(body.date),
      time: String(body.time ?? '17:00'),
      venue: String(body.venue ?? 'Sân Hồ Tây'),
      notes: body.notes ?? null,
    });
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Unknown' }, { status: 400 });
  }
}
