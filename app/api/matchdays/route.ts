import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { getActiveSeason, getNextWeekNumber, createMatchdayWithMatches } from '@/lib/db';

export async function POST(req: NextRequest) {
  if (!(await getSession())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const season = getActiveSeason();
  if (!season) return NextResponse.json({ error: 'Chưa có mùa giải đang chạy. Vào "Mùa giải" để kích hoạt một mùa.' }, { status: 400 });

  const weekNumber = getNextWeekNumber(season.id);
  if (weekNumber > season.total_weeks) {
    return NextResponse.json({
      error: `Mùa ${season.number} đã đủ ${season.total_weeks} tuần. Không thể thêm tuần ${weekNumber}. Tạo mùa mới hoặc tăng số tuần ở bản nháp.`,
    }, { status: 400 });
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
