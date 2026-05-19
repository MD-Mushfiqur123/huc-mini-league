import { requireAdmin } from '@/lib/auth';
import { getActiveSeason, getDraftSeason, getAllSeasons } from '@/lib/db';
import { redirect } from 'next/navigation';
import { SectionHead } from '@/components/admin/AdminShell';
import { EmptyDetailPane } from '@/components/admin/ListRail';
import SeasonActions from './SeasonActions';

export const dynamic = 'force-dynamic';

export default async function SeasonsPage() {
  await requireAdmin();
  const active = getActiveSeason();
  if (active) redirect(`/admin/mua-giai/${active.id}`);
  const draft = getDraftSeason();
  if (draft) redirect(`/admin/mua-giai/${draft.id}`);

  const all = getAllSeasons();
  const nextNumber = (all[0]?.number ?? 0) + 1;

  return (
    <>
      <div className="px-4 pt-5 lg:hidden">
        <SectionHead eyebrow="QUẢN LÝ MÙA" title="Mùa giải" />
        <div className="mb-5 rounded-2xl border-2 border-ink-900 bg-green-500 p-4 text-white shadow-[0_4px_0_var(--color-ink-900)]">
          <div className="font-display text-xl font-black italic leading-none tracking-tight">Chuẩn bị Mùa {nextNumber}.</div>
          <div className="mt-1 font-sans text-xs font-semibold leading-snug opacity-95">Đặt số tuần, số trận / tuần, ngày dự kiến.</div>
          <div className="mt-3"><SeasonActions nextNumber={nextNumber} /></div>
        </div>
      </div>
      <EmptyDetailPane>{all.length === 0 ? 'Chưa có mùa nào — chuẩn bị Mùa 1 trên thanh bên.' : 'Mùa hiện tại đã lưu trữ — chuẩn bị mùa mới.'}</EmptyDetailPane>
    </>
  );
}
