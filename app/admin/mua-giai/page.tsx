import { requireAdmin } from '@/lib/auth';
import { getActiveSeason, getDraftSeason, getAllSeasons } from '@/lib/db';
import { redirect } from 'next/navigation';
import { SectionHead } from '@/components/admin/AdminShell';
import SeasonActions from './SeasonActions';

export const dynamic = 'force-dynamic';

export default async function SeasonsPage() {
  await requireAdmin();
  const target = getActiveSeason() ?? getDraftSeason();
  if (target) redirect(`/admin/mua-giai/${target.id}`);

  const all = getAllSeasons();
  const nextNumber = (all[0]?.number ?? 0) + 1;

  return (
    <div className="px-4 pt-5 md:px-6 md:pt-6">
      <SectionHead eyebrow="QUẢN LÝ MÙA" title="Mùa giải" />
      <div className="rounded-2xl border-2 border-ink-900 bg-green-500 p-5 text-white shadow-[0_4px_0_var(--color-ink-900)] md:p-6">
        <div className="font-display text-2xl font-black italic leading-none tracking-tight md:text-3xl">Chuẩn bị Mùa {nextNumber}.</div>
        <div className="mt-2 font-sans text-sm font-semibold leading-snug opacity-95">
          {all.length === 0
            ? 'Chưa có mùa nào. Tạo bản nháp để đặt số tuần, số trận / tuần, ngày dự kiến.'
            : 'Mùa trước đã lưu trữ. Tạo bản nháp mới để bắt đầu mùa kế tiếp.'}
        </div>
        <div className="mt-4"><SeasonActions nextNumber={nextNumber} /></div>
      </div>
    </div>
  );
}
