import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { getDb, getMatchday } from '@/lib/db';

// Parse CSV of format: name,team,g,a,b,d,t,stl,pp,mvp
// team = green|red, mvp = true|false|1|0
export async function POST(req: NextRequest) {
  if (!await getSession()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { csv, matchday_id } = await req.json();
  const matchday = getMatchday(matchday_id);
  if (!matchday) return NextResponse.json({ error: 'Matchday not found' }, { status: 404 });

  const db = getDb();

  const lines = (csv as string).trim().split('\n').filter(Boolean);
  if (lines.length < 2) return NextResponse.json({ error: 'File trống' }, { status: 400 });

  const headers = lines[0].split(',').map(h => h.trim().toLowerCase().replace(/\r/, ''));
  const rows = lines.slice(1).map(line => {
    const vals = line.split(',').map(v => v.trim().replace(/\r/, '').replace(/"/g, ''));
    const obj: Record<string, string> = {};
    headers.forEach((h, i) => { obj[h] = vals[i] ?? ''; });
    return {
      name: obj['name'] || obj['họ tên'] || obj['hoten'] || '',
      team: (obj['team'] || 'green').toLowerCase().includes('red') ? 'red' : 'green',
      g:    parseInt(obj['g'] || '0') || 0,
      a:    parseInt(obj['a'] || '0') || 0,
      b:    parseInt(obj['b'] || '0') || 0,
      d:    parseInt(obj['d'] || '0') || 0,
      t:    parseInt(obj['t'] || '0') || 0,
      stl:  parseInt(obj['stl'] || '0') || 0,
      pp:   parseInt(obj['pp'] || '0') || 0,
      is_mvp: obj['mvp'] === 'true' || obj['mvp'] === '1',
    };
  });

  // Calculate team scores from pp totals — derive from team point totals
  // If green players' total pp > red players, they scored more
  // Actually we need score from file — look for green_score / red_score cols or derive
  // Simple approach: sum of green goals ≈ green_score
  const greenGoals = rows.filter(r => r.team === 'green').reduce((s, r) => s + r.g, 0);
  const redGoals   = rows.filter(r => r.team === 'red').reduce((s, r) => s + r.g, 0);

  const mvpRow = rows.find(r => r.is_mvp);
  const mvp_name = mvpRow?.name ?? rows.sort((a, b) => (b.g + b.a) - (a.g + a.a))[0]?.name ?? '';

  return NextResponse.json({
    matchday_id,
    green_score: greenGoals,
    red_score: redGoals,
    mvp_name,
    rows,
  });
}
