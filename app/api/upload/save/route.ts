import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { getDb, getPlayer, upsertPlayer, saveMatchdayResults } from '@/lib/db';

export async function POST(req: NextRequest) {
  if (!await getSession()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { matchday_id, green_score, red_score, rows } = await req.json();
  const db = getDb();

  // Resolve player IDs — create players if not found
  const stats = rows.map((r: { name: string; team: string; g: number; a: number; b: number; d: number; t: number; stl: number; pp: number; is_mvp: boolean }) => {
    let player = (db.prepare('SELECT * FROM players WHERE name = ?').get(r.name) as { id: string } | null);
    if (!player) {
      const newP = upsertPlayer({ name: r.name, role: 'HANDLER', number: null, status: 'active' });
      player = newP;
    }
    return { ...r, player_id: player.id };
  });

  const mvp = stats.find((r: { is_mvp: boolean }) => r.is_mvp);
  const mvp_player_id = mvp?.player_id ?? null;

  saveMatchdayResults(matchday_id, green_score, red_score, mvp_player_id, stats);

  return NextResponse.json({ ok: true });
}
