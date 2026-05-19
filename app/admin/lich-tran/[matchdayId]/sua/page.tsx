import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/auth';
import { getMatchday, getMatchesForMatchday, getRoster, getAllPlayers } from '@/lib/db';
import { SectionHead } from '@/components/admin/AdminShell';
import { formatMatchdayDate } from '@/lib/date';
import RosterEditor from './RosterEditor';
import WeekStatusActions from './WeekStatusActions';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

export default async function EditMatchdayPage({ params }: { params: Promise<{ matchdayId: string }> }) {
  await requireAdmin();
  const { matchdayId } = await params;
  const matchday = getMatchday(Number(matchdayId));
  if (!matchday) notFound();

  const matches = getMatchesForMatchday(matchday.id);
  const rosters = matches.map(m => ({ match: m, roster: getRoster(m.id) }));
  const allPlayers = getAllPlayers();

  return (
    <div className="px-4 pt-5 lg:px-6">
      <Link href="/admin/lich-tran" className="mb-3 inline-flex items-center gap-1.5 font-sans text-[12px] font-extrabold uppercase tracking-wider text-ink-500 no-underline lg:hidden">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
        Lịch trận
      </Link>
      <SectionHead
        eyebrow={`TUẦN ${matchday.week_number} · ${formatMatchdayDate(matchday.date)}`}
        title="Chỉnh sửa roster"
      />
      <div className="mb-5">
        <WeekStatusActions matchday={matchday} />
      </div>
      <RosterEditor matchday={matchday} rosters={rosters} allPlayers={allPlayers} />
    </div>
  );
}
