import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/auth';
import { getAllSeasons, getMatchdays } from '@/lib/db';
import { isoToDDMMYYYY } from '@/lib/date';
import { AdminChip, SectionHead } from '@/components/admin/AdminShell';
import SeasonActions from '../SeasonActions';
import SeasonDraftForm from './SeasonDraftForm';
import ActivateSeasonButton from './ActivateSeasonButton';
import DeleteDraftButton from './DeleteDraftButton';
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

  const eyebrow = season.status === 'draft' ? 'CHUẨN BỊ' : season.status === 'active' ? 'ĐANG DIỄN RA' : 'ĐÃ LƯU TRỮ';
  const chipVariant = season.status === 'draft' ? 'yellow' : season.status === 'active' ? 'green' : 'paper';
  const chipLabel = season.status === 'draft' ? 'NHÁP' : season.status === 'active' ? 'ĐANG DIỄN RA' : 'LƯU TRỮ';

  return (
    <div className="px-4 pt-5 lg:px-6">
      <Link href="/admin/mua-giai" className="mb-3 inline-flex items-center gap-1.5 font-sans text-[12px] font-extrabold uppercase tracking-wider text-ink-500 no-underline lg:hidden">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
        Mùa giải
      </Link>
      <SectionHead eyebrow={eyebrow} title={`Mùa ${season.number}`} />

      <div className="relative mb-5 rounded-2xl border-2 border-ink-900 bg-white p-5 shadow-[0_4px_0_var(--color-ink-900)]">
        <div className="absolute right-3.5 top-3.5">
          <AdminChip variant={chipVariant}>{chipLabel}</AdminChip>
        </div>

        {season.status === 'draft' ? (
          <div className="mt-2 space-y-5">
            <SeasonDraftForm season={season} />
            <div className="flex flex-wrap items-center gap-3 border-t-2 border-ink-100 pt-4">
              <ActivateSeasonButton seasonId={season.id} seasonNumber={season.number} />
              <DeleteDraftButton seasonId={season.id} seasonNumber={season.number} />
            </div>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-1">
              <div>
                <div className="font-num text-2xl font-black italic leading-none text-ink-900">
                  {completed}<span className="font-bold text-ink-300">/{season.total_weeks}</span>
                </div>
                <div className="mt-1 font-sans text-[9px] font-extrabold uppercase tracking-wider text-ink-500">TUẦN</div>
              </div>
              <div>
                <div className="font-num text-2xl font-black italic leading-none text-ink-900">{isoToDDMMYYYY(season.started_at) ?? '—'}</div>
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
                {season.status === 'active' ? `Còn ${season.total_weeks - completed} tuần nữa` : `Kết thúc ${isoToDDMMYYYY(season.ended_at) ?? '?'}`}
              </div>
            </div>
            <dl className="mt-4 grid grid-cols-3 gap-2 border-t-2 border-ink-100 pt-3 font-sans text-[11px]">
              <div><dt className="font-extrabold uppercase tracking-wider text-ink-500">Tuần</dt><dd className="font-num text-base font-black">{season.total_weeks}</dd></div>
              <div><dt className="font-extrabold uppercase tracking-wider text-ink-500">Trận / tuần</dt><dd className="font-num text-base font-black">{season.games_per_week}</dd></div>
              <div><dt className="font-extrabold uppercase tracking-wider text-ink-500">Ngày dự kiến</dt><dd className="font-num text-base font-black">{season.planned_start_date ?? '—'}</dd></div>
            </dl>
            {season.status === 'archived' && (
              <div className="mt-4">
                <SeasonActions nextNumber={season.number + 1} />
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
