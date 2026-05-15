import Link from 'next/link';
import {
  getActiveSeason, getSeasonLeaderboard, getMatchdays,
  getMatchesForMatchday, getMatchMvp, getPlayer,
} from '@/lib/db';
import { seedIfEmpty } from '@/lib/seed';
import { sortLeaderboard } from '@/lib/leaderboard';
import { formatScore } from '@/lib/scoring';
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
  const ranked = sortLeaderboard(rows);

  const king  = ranked.find(r => r.gender === 'male')   ?? null;
  const queen = ranked.find(r => r.gender === 'female') ?? null;

  const matchdays = getMatchdays(season.id);
  const completed = matchdays.filter(m => m.status === 'completed');
  const upcoming  = matchdays.filter(m => m.status === 'upcoming').sort((a, b) => a.round_number - b.round_number);

  const recentCompleted = completed.slice(0, 4);
  const nextGame = upcoming[0] ? `${upcoming[0].date} · ${upcoming[0].time}` : null;
  const seasonLabel = `MÙA ${season.number}`;

  const matchdaySummaries = recentCompleted.map(md => ({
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

  const upcomingSummaries = upcoming.slice(0, 2).map(md => ({
    id: md.id,
    round_number: md.round_number,
    date: md.date,
    status: md.status,
    matches: getMatchesForMatchday(md.id).map(m => ({
      id: m.id,
      match_number: m.match_number,
      green_score: null,
      red_score: null,
      status: m.status,
      mvp_name: null,
    })),
  }));

  return (
    <>
      <NavBar season={seasonLabel} nextGame={nextGame} />
      <main style={{ maxWidth: 1240, margin: '0 auto', padding: '28px 24px 56px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 360px', gap: 24, alignItems: 'start' }}>
          <Leaderboard rows={rows} season={`${seasonLabel} · VÒNG ${completed.length}/${season.total_rounds}`} />

          <aside style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <KingQueenPanel king={king} queen={queen} />

            {matchdaySummaries.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <SidebarHeader title="Vòng gần nhất" sub={matchdaySummaries[0].date} />
                {matchdaySummaries.map(md => <MatchdayCard key={md.id} matchday={md} />)}
              </div>
            )}

            {upcomingSummaries.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <SidebarHeader title="Sắp tới" sub={`Vòng ${upcomingSummaries[0].round_number} · ${upcomingSummaries[0].date}`} />
                {upcomingSummaries.map(md => <MatchdayCard key={md.id} matchday={md} />)}
              </div>
            )}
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

type Royal = { player_id: string; name: string; score: number } | null;

function KingQueenPanel({ king, queen }: { king: Royal; queen: Royal }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <SidebarHeader title="Đua King / Queen" sub="Top theo Score · cả mùa" />
      <div style={{ background: '#fff', border: '1px solid var(--ink-200)', borderRadius: 12, boxShadow: '0 4px 0 var(--ink-900)', overflow: 'hidden' }}>
        <RoyalRow label="KING"  emoji="♔" royal={king} />
        <div style={{ height: 1, background: 'var(--ink-200)' }} />
        <RoyalRow label="QUEEN" emoji="♕" royal={queen} />
      </div>
    </div>
  );
}

function RoyalRow({ label, emoji, royal }: { label: string; emoji: string; royal: Royal }) {
  return (
    <Link href={royal ? `/dia-thu/${royal.player_id}` : '#'} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 16px', textDecoration: 'none', color: 'inherit' }}>
      <span style={{ width: 36, height: 36, borderRadius: 999, background: 'var(--yellow-500)', border: '2px solid var(--ink-900)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--font-display)', fontWeight: 900, fontSize: 18, color: 'var(--ink-900)' }}>{emoji}</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 10, letterSpacing: '0.14em', color: 'var(--ink-500)' }}>{label}</div>
        <div style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 14, color: 'var(--ink-900)' }}>{royal?.name ?? '—'}</div>
      </div>
      {royal && (
        <span style={{ fontFamily: 'var(--font-num)', fontVariantNumeric: 'tabular-nums', fontWeight: 900, fontStyle: 'italic', fontSize: 20, color: 'var(--green-700)' }}>{formatScore(royal.score)}</span>
      )}
    </Link>
  );
}
