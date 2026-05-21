import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { getAllPlayers, upsertPlayer, DuplicatePlayerNameError } from '@/lib/db';

export async function GET() {
  return NextResponse.json(getAllPlayers());
}

export async function POST(req: NextRequest) {
  if (!await getSession()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await req.json();
  const name = String(body.name ?? '').trim();
  if (!name) return NextResponse.json({ error: 'Cần nhập tên.' }, { status: 400 });
  const gender = body.gender === 'female' ? 'female' : 'male';
  try {
    const player = upsertPlayer({
      id: body.id,
      name,
      gender,
      role: String(body.role ?? 'HANDLER'),
      number: body.number != null ? Number(body.number) : null,
    });
    return NextResponse.json(player);
  } catch (e) {
    if (e instanceof DuplicatePlayerNameError) {
      return NextResponse.json({ error: `Tên "${name}" đã tồn tại.` }, { status: 409 });
    }
    throw e;
  }
}
