import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { createSeason } from '@/lib/db';

export async function POST(req: NextRequest) {
  if (!(await getSession())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const total_weeks = Number(body.total_weeks ?? 5);
  const games_per_week = Number(body.games_per_week ?? 2);
  const planned_start_date = body.planned_start_date ?? null;
  try {
    const season = createSeason({ total_weeks, games_per_week, planned_start_date });
    return NextResponse.json(season, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    // Matches "Cannot create season: a/an <status> season already exists" from lib/db.ts createSeason
    const status = /season already exists$/i.test(message) ? 409 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
