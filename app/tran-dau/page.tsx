import { getActiveSeason, getMatchdays, getMatchesForMatchday, getMatchMvp, getPlayer } from '@/lib/db';
import NavBar from '@/components/NavBar';
import Footer from '@/components/Footer';
import MatchdayCard from '@/components/MatchdayCard';

export const dynamic = 'force-dynamic';

export default function MatchdaysPage() {
  const season = getActiveSeason();
  if (!season) return null;

  const matchdays = getMatchdays(season.id);
  const summaries = matchdays.map(md => ({
    id: md.id,
    round_number: md.round_number,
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
        mvp_name: mvpId ? getPlayer(mvpId)?.name ?? null : null,
      };
    }),
  }));

  return (
    <>
      <NavBar season={`MÙA ${season.number}`} nextGame={null} />
      <main style={{ maxWidth: 920, margin: '0 auto', padding: '28px 24px 56px', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <h1 style={{ fontFamily: 'var(--font-display)', fontWeight: 900, fontStyle: 'italic', fontSize: 36, letterSpacing: '-0.025em', color: 'var(--ink-900)' }}>Tất cả vòng đấu</h1>
        {summaries.map(md => <MatchdayCard key={md.id} matchday={md} />)}
      </main>
      <Footer />
    </>
  );
}
