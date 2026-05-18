import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/auth';
import { getMatch, getMatchday } from '@/lib/db';
import { AdminButton, SectionHead } from '@/components/admin/AdminShell';
import { formatMatchdayDate } from '@/lib/date';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

export default async function GhiTranMatchPage({ params }: { params: Promise<{ matchId: string }> }) {
  await requireAdmin();
  const { matchId } = await params;
  const match = getMatch(Number(matchId));
  if (!match) notFound();
  const matchday = getMatchday(match.matchday_id);

  return (
    <div className="px-4 pt-5 lg:px-6">
      <Link href="/admin/ghi-tran" className="mb-3 inline-flex items-center gap-1.5 font-sans text-[12px] font-extrabold uppercase tracking-wider text-ink-500 no-underline lg:hidden">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
        Ghi trận
      </Link>
      <SectionHead
        eyebrow={`VÒNG ${matchday?.round_number ?? '—'} · TRẬN ${match.match_number}`}
        title={matchday ? formatMatchdayDate(matchday.date) : 'Trận'}
      />

      <div className="mt-4 max-w-lg rounded-2xl border-2 border-ink-900 bg-white p-5 shadow-[0_4px_0_var(--color-ink-900)]">
        <div className="font-sans text-[13px] font-bold text-ink-700">
          Trận đã sẵn sàng. Nhấn để mở live tracker và ghi điểm.
        </div>
        <div className="mt-4">
          <Link href={`/admin/tran-dau/${match.id}/track`} className="no-underline">
            <AdminButton variant="primary" size="lg">Bắt đầu ghi</AdminButton>
          </Link>
        </div>
      </div>
    </div>
  );
}
