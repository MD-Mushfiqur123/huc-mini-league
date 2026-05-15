import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/auth';
import { getMatchday, getMatchesForMatchday, getRoster, getAllPlayers } from '@/lib/db';
import { AdminShell, SectionHead } from '@/components/admin/AdminShell';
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
      <div style={{ padding: '20px 18px 0' }}>
        <SectionHead eyebrow={`VÒNG ${matchday.round_number} · ${matchday.date}`} title="Chỉnh sửa roster" />
        <RosterEditor matchday={matchday} rosters={rosters} allPlayers={allPlayers} />
      </div>
    </AdminShell>
  );
}
