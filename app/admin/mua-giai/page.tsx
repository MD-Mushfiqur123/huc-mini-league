import { requireAdmin } from '@/lib/auth';
import { getActiveSeason } from '@/lib/db';
import { redirect } from 'next/navigation';
import { SectionHead } from '@/components/admin/AdminShell';
import { EmptyDetailPane } from '@/components/admin/ListRail';
import SeasonActions from './SeasonActions';

export const dynamic = 'force-dynamic';

export default async function SeasonsPage() {
  await requireAdmin();
  const active = getActiveSeason();

  if (active) redirect(`/admin/mua-giai/${active.id}`);

  return (
    <>
      <div className="px-4 pt-5 lg:hidden">
        <SectionHead eyebrow="QUẢN LÝ MÙA" title="Mùa giải" />
        <div className="mb-5 rounded-2xl border-2 border-ink-900 bg-green-500 p-4 text-white shadow-[0_4px_0_var(--color-ink-900)]">
          <div className="font-display text-xl font-black italic leading-none tracking-tight">Khởi động Mùa 1.</div>
          <div className="mt-1 font-sans text-xs font-semibold leading-snug opacity-95">Đặt tên, số vòng, ngày bắt đầu.</div>
          <div className="mt-3"><SeasonActions nextNumber={1} /></div>
        </div>
      </div>
      <EmptyDetailPane>Chưa có mùa nào — khởi động Mùa 1 trên thanh bên.</EmptyDetailPane>
    </>
  );
}
