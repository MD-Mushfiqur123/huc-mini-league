import { getActiveSeason, getSeasonLeaderboard, getMatchdays, getPlayer } from '@/lib/db';
import { seedIfEmpty } from '@/lib/seed';
import NavBar from '@/components/NavBar';
import Footer from '@/components/Footer';
import Leaderboard from '@/components/Leaderboard';
import MatchdayCard from '@/components/MatchdayCard';

export const dynamic = 'force-dynamic';

export default function HomePage() {
  seedIfEmpty();

  const season = getActiveSeason();
  if (!season) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--font-sans)', color: 'var(--ink-500)' }}>
        Chưa có mùa nào. Hãy vào trang admin để bắt đầu.
      </div>
    );
  }

  const rows = getSeasonLeaderboard(season.id);
  const matchdays = getMatchdays(season.id);
  const completed = matchdays.filter(m => m.status === 'completed');
  const upcoming  = matchdays.filter(m => m.status === 'upcoming').sort((a, b) => a.round_number - b.round_number);

  const recentCompleted = completed.slice(0, 4);
  const nextGame = upcoming[0] ? `${upcoming[0].date} · ${upcoming[0].time}` : null;

  const seasonLabel = `MÙA ${season.number}`;

  // Attach MVP names to recent games
  const recentGamesWithMvp = recentCompleted.map(m => ({
    ...m,
    mvp_name: m.mvp_player_id ? getPlayer(m.mvp_player_id)?.name ?? null : null,
  }));

  // Group completed by round descending for sidebar
  const byRound = recentGamesWithMvp.reduce<Record<number, typeof recentGamesWithMvp>>((acc, g) => {
    (acc[g.round_number] = acc[g.round_number] || []).push(g);
    return acc;
  }, {});
  const rounds = Object.keys(byRound).map(Number).sort((a, b) => b - a);

  return (
    <>
      <NavBar season={seasonLabel} nextGame={nextGame} />
      <main style={{ maxWidth: 1240, margin: '0 auto', padding: '28px 24px 56px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 360px', gap: 24, alignItems: 'start' }}>
          <Leaderboard rows={rows} season={`${seasonLabel} · VÒNG ${completed.length}/${season.total_rounds}`} />

          <aside style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {rounds.map(r => (
              <div key={r} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <SidebarHeader
                  title={`Vòng ${r} — Kết quả`}
                  sub={byRound[r][0].date}
                />
                {byRound[r].map(g => <MatchdayCard key={g.id} game={g} />)}
              </div>
            ))}

            {upcoming.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <SidebarHeader title="Sắp tới" sub={`Vòng ${upcoming[0].round_number} · ${upcoming[0].date}`} />
                {upcoming.slice(0, 2).map(g => (
                  <MatchdayCard key={g.id} game={{ ...g, mvp_name: null }} />
                ))}
              </div>
            )}

            {/* Hat distribution */}
            {rows.length > 0 && <HatDistribution rows={rows} />}
          </aside>
        </div>
      </main>
      <Footer />
    </>
  );
}

function SidebarHeader({ title, sub }: { title: string; sub: string }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 2, padding: '0 4px' }}>
      <h3 style={{ margin: 0, fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 18, color: 'var(--ink-900)', letterSpacing: '-0.01em' }}>{title}</h3>
      <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 500, fontSize: 12, color: 'var(--ink-500)' }}>{sub}</span>
    </div>
  );
}

type Row = { player_id: string; name: string; apps_green: number; apps_red: number };

function HatDistribution({ rows }: { rows: Row[] }) {
  const greenHeavy = rows.filter(p => p.apps_green >= p.apps_red).sort((a, b) => b.apps_green - a.apps_green).slice(0, 4);
  const redHeavy   = rows.filter(p => p.apps_red > p.apps_green).sort((a, b) => b.apps_red - a.apps_red).slice(0, 4);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <SidebarHeader title="Phân bố đội" sub="Số trận theo đội · cả mùa" />
      <div style={{ background: '#fff', border: '1px solid var(--ink-200)', borderRadius: 12, boxShadow: '0 4px 0 var(--ink-900)', overflow: 'hidden' }}>
        <TeamRoster label="GREEN" color="var(--green-500)" textColor="var(--ink-900)" players={greenHeavy} appKey="apps_green" />
        <div style={{ height: 1, background: 'var(--ink-200)' }} />
        <TeamRoster label="RED" color="var(--red-500)" textColor="#fff" players={redHeavy} appKey="apps_red" />
      </div>
    </div>
  );
}

function TeamRoster({ label, color, textColor, players, appKey }: { label: string; color: string; textColor: string; players: Row[]; appKey: keyof Row }) {
  return (
    <div>
      <div style={{ background: color, padding: '10px 14px', borderBottom: '1px solid var(--ink-200)', display: 'flex', alignItems: 'center', gap: 10 }}>
        <span style={{ width: 14, height: 14, borderRadius: 999, background: '#fff', border: '2px solid var(--ink-900)', flexShrink: 0 }} />
        <span style={{ marginLeft: 'auto', fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 10, letterSpacing: '0.12em', color: textColor, textTransform: 'uppercase' }}>HAY ĐẤU CHO ĐỘI NÀY</span>
      </div>
      <ul style={{ margin: 0, padding: '8px 14px', listStyle: 'none' }}>
        {players.map(p => (
          <li key={p.player_id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 0', fontFamily: 'var(--font-sans)' }}>
            <span style={{ fontWeight: 700, fontSize: 13, color: 'var(--ink-900)' }}>{p.name}</span>
            <span style={{ fontFamily: 'var(--font-num)', fontWeight: 800, fontSize: 12, color: 'var(--ink-500)' }}>{p[appKey] as number} trận</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
