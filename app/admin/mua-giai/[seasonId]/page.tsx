import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/auth';
import { getAllSeasons, getMatchdays } from '@/lib/db';
import { AdminChip, SectionHead } from '@/components/admin/AdminShell';
import SeasonActions from '../SeasonActions';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

export default async function SeasonDetailPage({ params }: { params: Promise<{ seasonId: string }> }) {
  await requireAdmin();
  const { seasonId } = await params;
  const id = Number(seasonId);
  const seasons = getAllSeasons();
  const season = seasons.find(s => s.id === id);
  if (!season) notFound();

  const matchdays = getMatchdays(season.id);
  const completed = matchdays.filter(m => m.status === 'completed').length;

  return (
    <div className="px-4 pt-5 lg:px-6">
      <Link href="/admin/mua-giai" className="mb-3 inline-flex items-center gap-1.5 font-sans text-[12px] font-extrabold uppercase tracking-wider text-ink-500 no-underline lg:hidden">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
        Mùa giải
      </Link>
      <SectionHead eyebrow={season.status === 'active' ? 'ĐANG DIỄN RA' : 'ĐÃ LƯU TRỮ'} title={`Mùa ${season.number}`} />

      <div className="relative mb-5 overflow-hidden rounded-2xl border-2 border-ink-900 bg-white p-5 shadow-[0_4px_0_var(--color-ink-900)]">
        <div className="absolute right-3.5 top-3.5">
          <AdminChip variant={season.status === 'active' ? 'green' : 'paper'}>
            {season.status === 'active' ? 'ĐANG' : 'LƯU TRỮ'}
          </AdminChip>
        </div>
        <div className="grid grid-cols-2 gap-1">
          <div>
            <div className="font-num text-2xl font-black italic leading-none text-ink-900">
              {completed}<span className="font-bold text-ink-300">/{season.total_weeks}</span>
            </div>
            <div className="mt-1 font-sans text-[9px] font-extrabold uppercase tracking-wider text-ink-500">VÒNG</div>
          </div>
          <div>
            <div className="font-num text-2xl font-black italic leading-none text-ink-900">{season.started_at ?? '—'}</div>
            <div className="mt-1 font-sans text-[9px] font-extrabold uppercase tracking-wider text-ink-500">BẮT ĐẦU</div>
          </div>
        </div>
        <div className="mt-4">
          <div className="relative h-3.5 overflow-hidden rounded-full border-2 border-ink-900 bg-green-050">
            <div
              className={`absolute inset-y-0 left-0 bg-green-500 ${completed < season.total_weeks ? 'border-r-2 border-ink-900' : ''}`}
              style={{ width: `${Math.min(100, (completed / season.total_weeks) * 100)}%` }}
            />
          </div>
          <div className="mt-1.5 font-sans text-[11px] font-bold text-ink-500">
            {season.status === 'active' ? `Còn ${season.total_weeks - completed} vòng nữa` : `Kết thúc ${season.ended_at ?? '?'}`}
          </div>
        </div>
        {season.status === 'active' && (
          <div className="mt-4">
            <SeasonActions nextNumber={season.number + 1} />
          </div>
        )}
      </div>
    </div>
  );
}
