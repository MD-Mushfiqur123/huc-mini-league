import { notFound } from 'next/navigation';
import { getPlayer, getActiveSeason, getSeasonLeaderboard, getPlayerGameLog } from '@/lib/db';
import NavBar from '@/components/NavBar';
import Footer from '@/components/Footer';
import PlayerProfile from '@/components/PlayerProfile';

export const dynamic = 'force-dynamic';

export default function PlayerPage({ params }: { params: { id: string } }) {
  const player = getPlayer(params.id);
  if (!player) notFound();

  const season = getActiveSeason();
  if (!season) notFound();

  const rows = getSeasonLeaderboard(season.id);
  const totalsRow = rows.find(r => r.player_id === params.id);
  if (!totalsRow) notFound();

  const log = getPlayerGameLog(params.id);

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
