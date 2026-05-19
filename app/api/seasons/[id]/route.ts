import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { updateDraftSeason, deleteDraftSeason } from '@/lib/db';

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, { params }: Ctx) {
  if (!(await getSession())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const patch: Parameters<typeof updateDraftSeason>[1] = {};
  if (body.total_weeks !== undefined) patch.total_weeks = Number(body.total_weeks);
  if (body.games_per_week !== undefined) patch.games_per_week = Number(body.games_per_week);
  if (body.planned_start_date !== undefined) patch.planned_start_date = body.planned_start_date || null;
  try {
    const season = updateDraftSeason(Number(id), patch);
    return NextResponse.json(season);
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Unknown error' }, { status: 400 });
  }
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  if (!(await getSession())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  try {
    deleteDraftSeason(Number(id));
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Unknown error' }, { status: 400 });
  }
}
