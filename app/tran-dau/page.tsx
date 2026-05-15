import { getActiveSeason, getMatchdays, getPlayer } from '@/lib/db';
import NavBar from '@/components/NavBar';
import Footer from '@/components/Footer';
import MatchdayCard from '@/components/MatchdayCard';

export const dynamic = 'force-dynamic';

export default function MatchdaysPage() {
  const season = getActiveSeason();
  if (!season) return null;

  const matchdays = getMatchdays(season.id);
  const grouped: Record<number, typeof matchdays> = {};
  matchdays.forEach(m => { (grouped[m.round_number] = grouped[m.round_number] || []).push(m); });
  const rounds = Object.keys(grouped).map(Number).sort((a, b) => b - a);

  const completed = matchdays.filter(m => m.status === 'completed');
  const upcoming  = matchdays.filter(m => m.status === 'upcoming');
  const nextGame  = upcoming.sort((a, b) => a.round_number - b.round_number)[0];

  const gamesWithMvp = matchdays.map(m => ({
    ...m,
    mvp_name: m.mvp_player_id ? getPlayer(m.mvp_player_id)?.name ?? null : null,
  }));
  const byRound: Record<number, typeof gamesWithMvp> = {};
  gamesWithMvp.forEach(m => { (byRound[m.round_number] = byRound[m.round_number] || []).push(m); });

  return (
    <>
      <NavBar season={`MÙA ${season.number}`} nextGame={nextGame ? `${nextGame.date} · ${nextGame.time}` : null} />
      <main style={{ maxWidth: 1240, margin: '0 auto', padding: '28px 24px 56px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 40 }}>
          {rounds.map(r => {
            const games = byRound[r] || [];
            const first = games[0];
            return (
              <section key={r}>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginBottom: 16 }}>
                  <h2 style={{ margin: 0, fontFamily: 'var(--font-display)', fontWeight: 900, fontStyle: 'italic', fontSize: 36, letterSpacing: '-0.025em' }}>
                    Vòng {r}<span style={{ color: 'var(--green-500)' }}>.</span>
                  </h2>
                  <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 600, fontSize: 13, color: 'var(--ink-500)' }}>{first?.date ?? ''}</span>
                  {first?.venue && <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 500, fontSize: 13, color: 'var(--ink-300)' }}>· {first.venue}</span>}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))', gap: 16 }}>
                  {games.map(g => <MatchdayCard key={g.id} game={g} />)}
                </div>
              </section>
            );
          })}
        </div>
      </main>
      <Footer />
    </>
  );
}
