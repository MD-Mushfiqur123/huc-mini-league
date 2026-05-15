import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { getAllPlayers, upsertPlayer } from '@/lib/db';

export async function GET() {
  return NextResponse.json(getAllPlayers());
}

export async function POST(req: NextRequest) {
  if (!await getSession()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await req.json();
  const gender = body.gender === 'female' ? 'female' : 'male';
  const player = upsertPlayer({
    id: body.id,
    name: String(body.name),
    gender,
    role: String(body.role ?? 'HANDLER'),
    number: body.number != null ? Number(body.number) : null,
  });
  return NextResponse.json(player);
}
