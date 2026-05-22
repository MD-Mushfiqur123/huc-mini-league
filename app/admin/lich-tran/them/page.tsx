import Link from 'next/link';
import { requireAdmin } from '@/lib/auth';
import { getActiveSeason, getMatchdays, getNextWeekNumber } from '@/lib/db';
import { NewWeekForm } from './NewWeekForm';

export const dynamic = 'force-dynamic';

export default async function NewMatchdayPage() {
  await requireAdmin();
  const season = getActiveSeason();

  if (!season) {
    return (
      <div className="px-4 pt-4 lg:px-6">
        <Link href="/admin/lich-tran" className="mb-3 inline-flex items-center gap-1.5 font-sans text-[12px] font-extrabold uppercase tracking-wider text-ink-500 no-underline lg:hidden">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
          Lịch trận
        </Link>
        <p className="font-sans text-sm font-bold text-ink-500">
          Chưa có mùa giải đang chạy. Vào <Link href="/admin/mua-giai" className="font-extrabold text-ink-900 underline">Mùa giải</Link> để kích hoạt một mùa.
        </p>
      </div>
    );
  }

  const nextWeekNumber = getNextWeekNumber(season.id);
  const isFull = nextWeekNumber > season.total_weeks;

  if (isFull) {
    return (
      <div className="px-4 pt-4 lg:px-6">
        <Link href="/admin/lich-tran" className="mb-3 inline-flex items-center gap-1.5 font-sans text-[12px] font-extrabold uppercase tracking-wider text-ink-500 no-underline lg:hidden">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
          Lịch trận
        </Link>
        <div className="mb-1 font-sans text-[10px] font-extrabold uppercase tracking-wider text-green-700">THÊM VÀO LỊCH</div>
        <h2 className="m-0 mb-2 font-display text-[28px] font-black italic leading-none tracking-tight">Mùa đã đầy<span className="text-green-500">.</span></h2>
        <p className="m-0 mb-5 font-sans text-[13px] font-medium leading-snug text-ink-500">
          Mùa {season.number} đã đủ {season.total_weeks} tuần. Xoá một tuần để tạo mới, hoặc tăng số tuần ở bản nháp.
        </p>
      </div>
    );
  }

  const matchdays = getMatchdays(season.id);
  const isGapFill = matchdays.some(m => m.week_number > nextWeekNumber);

  return <NewWeekForm nextWeekNumber={nextWeekNumber} isGapFill={isGapFill} />;
}
