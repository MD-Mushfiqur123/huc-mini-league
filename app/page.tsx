import Link from 'next/link';
import {
  getActiveSeason, getSeasonLeaderboard, getMatchdays,
} from '@/lib/db';
import { seedIfEmpty } from '@/lib/seed';
import { sortLeaderboard } from '@/lib/leaderboard';
import { formatScore } from '@/lib/scoring';
import { compareTiebreaker, type TiebreakerRow, type TiebreakerStatKey } from '@/lib/tiebreakers';
import { formatMatchdayDateShort } from '@/lib/date';
import NavBar from '@/components/NavBar';
import Footer from '@/components/Footer';
import Leaderboard from '@/components/Leaderboard';
import { RankChip } from '@/components/ui/tokens';

export const dynamic = 'force-dynamic';

export default function HomePage() {
  // seedIfEmpty(); // disabled for E2E test

  const season = getActiveSeason();
  if (!season) {
    return (
      <div className="flex min-h-screen items-center justify-center font-sans text-ink-500">
        Chưa có mùa nào. Hãy vào trang admin để bắt đầu.
      </div>
    );
  }

  const rowsRaw = getSeasonLeaderboard(season.id);
  const ranked = sortLeaderboard(rowsRaw);

  const king  = ranked.find(r => r.gender === 'male'   && r.matches_played > 0) ?? null;
  const queen = ranked.find(r => r.gender === 'female' && r.matches_played > 0) ?? null;

  const toTbRow = (r: typeof rowsRaw[number], primary: number): TiebreakerRow => ({
    primary,
    female: r.gender === 'female',
    w: r.w,
    pp: r.pp,
    gab: r.g + r.a + r.b,
    taDrop: r.ta + r.d,
    name: r.name,
  });

  const topBy = (key: 'g' | 'a' | 'b' | 'w') => {
    const skipKey: TiebreakerStatKey = key === 'w' ? 'w' : 'gab';
    const sorted = [...rowsRaw].sort((a, b) =>
      compareTiebreaker(toTbRow(a, a[key]), toTbRow(b, b[key]), [skipKey]),
    );
    return sorted[0] && sorted[0][key] > 0 ? sorted[0] : null;
  };
  const topG = topBy('g');
  const topA = topBy('a');
  const topB = topBy('b');
  const topW = topBy('w');

  const topPP3 = [...rowsRaw]
    .filter(r => r.pp > 0)
    .sort((a, b) => compareTiebreaker(toTbRow(a, a.pp), toTbRow(b, b.pp), ['pp']))
    .slice(0, 3);

  const matchdays = getMatchdays(season.id);
  const completed = matchdays.filter(m => m.status === 'completed');
  const upcoming  = matchdays.filter(m => m.status === 'upcoming').sort((a, b) => a.week_number - b.week_number);

  const completedAsc = [...completed].sort((a, b) => a.week_number - b.week_number);
  const priorWeek = completedAsc.length >= 2 ? completedAsc[completedAsc.length - 2].week_number : null;
  const priorRows = priorWeek !== null ? getSeasonLeaderboard(season.id, priorWeek) : [];
  const priorRankByPlayer = new Map<string, number>();
  sortLeaderboard(priorRows).forEach((p, i) => priorRankByPlayer.set(p.player_id, i + 1));
  const rows = rowsRaw.map(r => ({ ...r, lastRank: priorRankByPlayer.get(r.player_id) }));

  const nextGame = upcoming[0] ? `${formatMatchdayDateShort(upcoming[0].date)} · ${upcoming[0].time}` : null;
  const seasonLabel = `MÙA ${season.number}`;

  return (
    <>
      <NavBar season={seasonLabel} nextGame={nextGame} />
      <main className="mx-auto w-full max-w-[1240px] px-4 pt-7 pb-14 md:px-6">
        <div className="grid items-start gap-6 md:grid-cols-[1fr_360px]">
          <Leaderboard rows={rows} season={`${seasonLabel} · TUẦN ${completed.length}/${season.total_weeks}`} />

          <aside className="flex flex-col gap-5 md:sticky md:top-[68px] md:self-start">
            <KingQueenPanel king={king} queen={queen} />

            {(topG || topA || topB || topW) && <TopStatsPanel topG={topG} topA={topA} topB={topB} topW={topW} />}

            {topPP3.length > 0 && <TopPPPanel leaders={topPP3} />}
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

type TopLeader = { player_id: string; name: string; g: number; a: number; b: number; w: number } | null;

function TopStatsPanel({ topG, topA, topB, topW }: { topG: TopLeader; topA: TopLeader; topB: TopLeader; topW: TopLeader }) {
  return (
    <div className="flex flex-col gap-3">
      <SidebarHeader title="Top thống kê" sub="Mùa hiện tại" />
      <div className="overflow-hidden rounded-xl border border-ink-200 bg-white shadow-[0_4px_0_var(--color-ink-900)]">
        <TopStatRow label="GOAL"   abbr="G" leader={topG} value={topG?.g} />
        <div className="h-px bg-ink-200" />
        <TopStatRow label="ASSIST" abbr="A" leader={topA} value={topA?.a} />
        <div className="h-px bg-ink-200" />
        <TopStatRow label="BLOCK"  abbr="B" leader={topB} value={topB?.b} />
        <div className="h-px bg-ink-200" />
        <TopStatRow label="WIN"    abbr="W" leader={topW} value={topW?.w} />
      </div>
    </div>
  );
}

function TopStatRow({ label, abbr, leader, value }: { label: string; abbr: string; leader: TopLeader; value: number | undefined }) {
  return (
    <Link href={leader ? `/dia-thu/${leader.player_id}` : '#'} className="flex items-center gap-3 p-4 no-underline">
      <span className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-ink-900 bg-green-500 font-num text-base font-black italic text-white">{abbr}</span>
      <div className="min-w-0 flex-1">
        <div className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-500">{label}</div>
        <div className="truncate font-sans text-sm font-extrabold text-ink-900">{leader?.name ?? '—'}</div>
      </div>
      {value !== undefined && (
        <span className="font-num text-xl font-black italic tabular-nums text-green-700">{value}</span>
      )}
    </Link>
  );
}

type PPLeader = { player_id: string; name: string; pp: number };

function TopPPPanel({ leaders }: { leaders: PPLeader[] }) {
  return (
    <div className="flex flex-col gap-3">
      <SidebarHeader title="Lầy" sub="Top PP · Points Played" />
      <div className="overflow-hidden rounded-xl border border-ink-200 bg-white shadow-[0_4px_0_var(--color-ink-900)]">
        {leaders.map((p, i) => (
          <div key={p.player_id}>
            {i > 0 && <div className="h-px bg-ink-200" />}
            <Link href={`/dia-thu/${p.player_id}`} className="flex items-center gap-3 p-4 no-underline">
              <RankChip rank={i + 1} />
              <div className="min-w-0 flex-1">
                <div className="truncate font-sans text-sm font-extrabold text-ink-900">{p.name}</div>
              </div>
              <span className="font-num text-xl font-black italic tabular-nums text-green-700">{p.pp}</span>
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}
