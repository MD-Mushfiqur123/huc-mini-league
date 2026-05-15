import { notFound } from 'next/navigation';
import { getPlayer, getActiveSeason, getSeasonLeaderboard, getPlayerMatchLog } from '@/lib/db';
import NavBar from '@/components/NavBar';
import Footer from '@/components/Footer';
import PlayerProfile from '@/components/PlayerProfile';

export const dynamic = 'force-dynamic';

export default async function PlayerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const player = getPlayer(id);
  if (!player) notFound();

  const season = getActiveSeason();
  if (!season) notFound();

  const rows = getSeasonLeaderboard(season.id);
  const totalsRow = rows.find(r => r.player_id === id);
  if (!totalsRow) notFound();

  const log = getPlayerMatchLog(id, season.id).map(l => ({
    match_id: l.match_id,
    round_number: l.round_number,
    match_number: l.match_number,
    date: l.date,
    team: l.team,
    green_score: l.green_score,
    red_score: l.red_score,
    g: l.g, a: l.a, b: l.b, ta: l.ta, d: l.d, stl: l.stl, pp: l.pp,
  }));

  return (
    <>
      <NavBar season={`MÙA ${season.number}`} nextGame={null} />
      <main style={{ maxWidth: 1240, margin: '0 auto', padding: '28px 24px 56px' }}>
        <PlayerProfile totals={totalsRow} log={log} />
      </main>
      <Footer />
    </>
  );
}
