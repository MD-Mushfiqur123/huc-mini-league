import { notFound } from 'next/navigation';
import { getPlayer, getActiveSeason, getSeasonLeaderboard, getPlayerMatchLog } from '@/lib/db';
import type { LeaderboardEntry } from '@/lib/leaderboard';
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
  const totalsRow: LeaderboardEntry = rows.find(r => r.player_id === id) ?? {
    player_id: player.id,
    name: player.name,
    gender: player.gender,
    role: player.role,
    number: player.number,
    matches_played: 0,
    pp: 0, g: 0, a: 0, b: 0, ta: 0, d: 0, stl: 0, c: 0,
    pd: 0,
    apps_green: 0,
    apps_red: 0,
    w: 0,
    l: 0,
  };

  const log = getPlayerMatchLog(id, season.id).map(l => ({
    match_id: l.match_id,
    week_number: l.week_number,
    match_number: l.match_number,
    date: l.date,
    team: l.team,
    green_score: l.green_score,
    red_score: l.red_score,
    g: l.g, a: l.a, b: l.b, ta: l.ta, d: l.d, stl: l.stl, c: l.c, pp: l.pp,
  }));

  return (
    <>
      <NavBar season={`MÙA ${season.number}`} nextGame={null} />
      <main className="mx-auto w-full max-w-[1240px] px-4 pt-7 pb-14 md:px-6">
        <PlayerProfile totals={totalsRow} log={log} />
      </main>
      <Footer />
    </>
  );
}
