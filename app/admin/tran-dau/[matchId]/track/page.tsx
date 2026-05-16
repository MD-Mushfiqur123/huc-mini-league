import { requireAdmin } from '@/lib/auth';
import { getMatch, getRoster, getMatchday } from '@/lib/db';
import { listPoints } from '@/lib/points';
import { AdminShell } from '@/components/admin/AdminShell';
import { notFound } from 'next/navigation';
import Tracker from './Tracker';

export const dynamic = 'force-dynamic';

export default async function TrackerPage({ params }: { params: Promise<{ matchId: string }> }) {
  await requireAdmin();
  const { matchId } = await params;
  const id = Number(matchId);
  const match = getMatch(id);
  if (!match) notFound();
  const matchday = getMatchday(match.matchday_id);
  const roster = getRoster(id);
  const points = listPoints(id);

  const initial = {
    matchId: id,
    roundNumber: matchday?.round_number ?? 0,
    matchNumber: match.match_number,
    date: matchday?.date ?? '',
    greenScore: match.green_score ?? 0,
    redScore: match.red_score ?? 0,
    status: match.status,
    roster: roster.map(r => ({ player_id: r.player_id, name: r.name, team: r.team })),
    points: points.map(p => ({
      point_number: p.point_number,
      scoring_team: p.scoring_team,
      is_callahan: p.is_callahan,
      participants_green: p.participants_green,
      participants_red: p.participants_red,
      tallies: p.tallies,
      client_uuid: p.client_uuid,
    })),
  };

  return (
    <AdminShell title={`V${initial.roundNumber} · T${initial.matchNumber} · Ghi trận`} back="/admin/ghi-tran">
      <Tracker initial={initial} />
    </AdminShell>
  );
}
