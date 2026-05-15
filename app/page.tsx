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
      <div className="flex min-h-screen items-center justify-center font-sans text-ink-500">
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
      <main className="mx-auto w-full max-w-[1240px] px-4 pt-7 pb-14 md:px-6">
        <div className="grid items-start gap-6 md:grid-cols-[1fr_360px]">
          <Leaderboard rows={rows} season={`${seasonLabel} · VÒNG ${completed.length}/${season.total_rounds}`} />

          <aside className="flex flex-col gap-5">
            <KingQueenPanel king={king} queen={queen} />

            {matchdaySummaries.length > 0 && (
              <div className="flex flex-col gap-3">
                <SidebarHeader title="Vòng gần nhất" sub={matchdaySummaries[0].date} />
                {matchdaySummaries.map(md => <MatchdayCard key={md.id} matchday={md} />)}
              </div>
            )}

            {upcomingSummaries.length > 0 && (
              <div className="flex flex-col gap-3">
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
    <div className="flex flex-col gap-0.5 px-1">
      <h3 className="m-0 font-sans text-lg font-extrabold tracking-tight text-ink-900">{title}</h3>
      <span className="font-sans text-xs font-medium text-ink-500">{sub}</span>
    </div>
  );
}

type Royal = { player_id: string; name: string; score: number } | null;

function KingQueenPanel({ king, queen }: { king: Royal; queen: Royal }) {
  return (
    <div className="flex flex-col gap-3">
      <SidebarHeader title="Đua King / Queen" sub="Top theo Score · cả mùa" />
      <div className="overflow-hidden rounded-xl border border-ink-200 bg-white shadow-[0_4px_0_var(--color-ink-900)]">
        <div className="flex flex-col md:flex-row">
          <div className="flex-1"><RoyalRow label="KING" emoji="♔" royal={king} /></div>
          <div className="h-px bg-ink-200 md:h-auto md:w-px" />
          <div className="flex-1"><RoyalRow label="QUEEN" emoji="♕" royal={queen} /></div>
        </div>
      </div>
    </div>
  );
}

function RoyalRow({ label, emoji, royal }: { label: string; emoji: string; royal: Royal }) {
  return (
    <Link href={royal ? `/dia-thu/${royal.player_id}` : '#'} className="flex h-full items-center gap-3 p-4 no-underline">
      <span className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-ink-900 bg-yellow-500 font-display text-lg font-black text-ink-900">{emoji}</span>
      <div className="min-w-0 flex-1">
        <div className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-500">{label}</div>
        <div className="font-sans text-sm font-extrabold text-ink-900">{royal?.name ?? '—'}</div>
      </div>
      {royal && (
        <span className="font-num text-xl font-black italic tabular-nums text-green-700">{formatScore(royal.score)}</span>
      )}
    </Link>
  );
}
