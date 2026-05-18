import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/auth';
import { getMatchday, getMatchesForMatchday, getRoster, getAllPlayers } from '@/lib/db';
import { AdminShell, SectionHead } from '@/components/admin/AdminShell';
import { formatMatchdayDate } from '@/lib/date';
import RosterEditor from './RosterEditor';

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
    <AdminShell>
      <div className="px-4 pt-5 lg:px-6">
        <SectionHead eyebrow={`VÒNG ${matchday.round_number} · ${formatMatchdayDate(matchday.date)}`} title="Chỉnh sửa roster" />
        <RosterEditor matchday={matchday} rosters={rosters} allPlayers={allPlayers} />
      </div>
    </AdminShell>
  );
}
