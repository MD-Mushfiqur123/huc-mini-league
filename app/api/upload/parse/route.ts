import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { getMatch } from '@/lib/db';

export async function POST(req: NextRequest) {
  if (!await getSession()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { csv, match_id } = await req.json();
  const match = getMatch(Number(match_id));
  if (!match) return NextResponse.json({ error: 'Match not found' }, { status: 404 });

  const lines = String(csv).trim().split('\n').filter(Boolean);
  if (lines.length < 2) return NextResponse.json({ error: 'File trống' }, { status: 400 });

  const headers = lines[0].split(',').map(h => h.trim().toLowerCase().replace(/\r/, ''));
  const rows = lines.slice(1).map(line => {
    const vals = line.split(',').map(v => v.trim().replace(/\r/, '').replace(/"/g, ''));
    const obj: Record<string, string> = {};
    headers.forEach((h, i) => { obj[h] = vals[i] ?? ''; });
    return {
      name: obj['name'] || obj['họ tên'] || obj['hoten'] || '',
      team: (obj['team'] || 'green').toLowerCase().includes('red') ? 'red' : 'green',
      g:   parseInt(obj['g']   || '0') || 0,
      a:   parseInt(obj['a']   || '0') || 0,
      b:   parseInt(obj['b']   || '0') || 0,
      ta:  parseInt(obj['ta']  || obj['t'] || '0') || 0,
      d:   parseInt(obj['d']   || '0') || 0,
      stl: parseInt(obj['stl'] || '0') || 0,
      pp:  parseInt(obj['pp']  || '0') || 0,
    };
  });

  const greenScore = rows.filter(r => r.team === 'green').reduce((s, r) => s + r.g, 0);
  const redScore   = rows.filter(r => r.team === 'red').reduce((s, r) => s + r.g, 0);

  return NextResponse.json({
    match_id: Number(match_id),
    green_score: greenScore,
    red_score: redScore,
    rows,
  });
}
