import { getActiveSeason, getMatchdays, getMatchesForMatchday, getMatchMvp, getPlayer } from '@/lib/db';
import NavBar from '@/components/NavBar';
import Footer from '@/components/Footer';
import MatchdayCard from '@/components/MatchdayCard';

export const dynamic = 'force-dynamic';

export default function MatchdaysPage() {
  const season = getActiveSeason();
  if (!season) return null;

  const matchdays = getMatchdays(season.id).sort((a, b) => a.week_number - b.week_number);
  const summaries = matchdays.map(md => ({
    id: md.id,
    week_number: md.week_number,
    date: md.date,
    status: md.status,
    matches: getMatchesForMatchday(md.id).map(m => {
      const mvpId = m.status === 'completed' ? getMatchMvp(m.id) : null;
      return {
        id: m.id,
        match_number: m.match_number,
        green_score: m.green_score,
        red_score: m.red_score,
        status: m.status,
        mvp_player_id: mvpId ?? null,
        mvp_name: mvpId ? getPlayer(mvpId)?.name ?? null : null,
      };
    }),
  }));

  return (
    <>
      <NavBar season={`MÙA ${season.number}`} nextGame={null} />
      <main className="mx-auto flex w-full max-w-[920px] flex-col gap-4 px-4 pt-7 pb-14 md:px-6">
        <h1 className="font-display text-3xl font-black italic tracking-tight text-ink-900 md:text-4xl">Tất cả tuần đấu</h1>
        {summaries.map(md => <MatchdayCard key={md.id} matchday={md} />)}
      </main>
      <Footer />
    </>
  );
}
