import { requireAdmin } from '@/lib/auth';
import { getActiveSeason, getMatchesForSeason } from '@/lib/db';
import { AdminButton, SectionHead } from '@/components/admin/AdminShell';
import { EmptyDetailPane } from '@/components/admin/ListRail';
import { formatMatchdayDateShort } from '@/lib/date';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

export default async function GhiTranPage() {
  await requireAdmin();
  const season = getActiveSeason();
  const matches = season ? getMatchesForSeason(season.id) : [];
  const open = matches.filter(m => m.status === 'upcoming');

  return (
    <>
      <div className="px-4 pt-5 lg:hidden">
        <SectionHead eyebrow="LIVE · TRACKER" title="Chọn trận để ghi" />
        {open.length === 0 && (
          <p className="font-sans text-sm font-medium text-ink-500">Không có trận nào đang chờ ghi.</p>
        )}
        <div className="flex flex-col gap-3">
          {open.map(m => (
            <Link key={m.id} href={`/admin/ghi-tran/${m.id}`} className="no-underline">
              <div className="flex items-center justify-between rounded-xl border-2 border-ink-900 bg-white px-4 py-3 shadow-[0_2px_0_var(--color-ink-900)]">
                <div className="flex flex-col">
                  <span className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-500">
                    Vòng {m.round_number} · Trận {m.match_number}
                  </span>
                  <span className="mt-1 font-sans text-[14px] font-bold text-ink-900">
                    {formatMatchdayDateShort(m.date)}
                  </span>
                </div>
                <AdminButton variant="primary" size="md">Mở</AdminButton>
              </div>
            </Link>
          ))}
        </div>
      </div>
      <EmptyDetailPane>Chọn trận từ danh sách bên trái.</EmptyDetailPane>
    </>
  );
}
