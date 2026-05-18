import { requireAdmin } from '@/lib/auth';
import { getActiveSeason, getMatchesForSeason } from '@/lib/db';
import { AdminShell, SectionHead, AdminButton } from '@/components/admin/AdminShell';
import { formatMatchdayDateShort } from '@/lib/date';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

export default async function GhiTranPage() {
  await requireAdmin();
  const season = getActiveSeason();
  const matches = season ? getMatchesForSeason(season.id) : [];
  const open = matches.filter(m => m.status === 'upcoming');

  return (
    <AdminShell title="Ghi trận">
      <div className="px-4 pt-5 lg:px-6">
        <SectionHead eyebrow="LIVE · TRACKER" title="Chọn trận để ghi" />
        {open.length === 0 && (
          <p className="font-sans text-sm font-medium text-ink-500">Không có trận nào đang chờ ghi.</p>
        )}
        <div className="flex flex-col gap-3">
          {open.map(m => (
            <div key={m.id} className="flex items-center justify-between rounded-xl border-2 border-ink-900 bg-white px-4 py-3 shadow-[0_2px_0_var(--color-ink-900)]">
              <div className="flex flex-col">
                <span className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-500">Vòng {m.round_number} · Trận {m.match_number}</span>
                <span className="mt-1 font-sans text-[14px] font-bold text-ink-900">{formatMatchdayDateShort(m.date)}</span>
              </div>
              <Link href={`/admin/tran-dau/${m.id}/track`} className="no-underline">
                <AdminButton size="md" variant="primary">Bắt đầu</AdminButton>
              </Link>
            </div>
          ))}
        </div>
      </div>
    </AdminShell>
  );
}
