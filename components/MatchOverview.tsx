import Link from 'next/link';
import { computeMatchScore, formatScore } from '@/lib/scoring';
import { deriveMatchMvp, type MatchPlayerRow } from '@/lib/mvp';
import { formatMatchdayDate } from '@/lib/date';
import { compareTiebreaker, type TiebreakerRow } from '@/lib/tiebreakers';

type RosterEntry = {
  player_id: string;
  name: string;
  gender: 'male' | 'female';
  role: string;
  number: number | null;
  team: 'green' | 'red';
  g: number; a: number; b: number; ta: number; d: number; stl: number; c: number; pp: number;
};

type Props = {
  matchday: { week_number: number; date: string; venue: string };
  match: { id: number; match_number: number; green_score: number | null; red_score: number | null; status: string };
  roster: RosterEntry[];
};

export default function MatchOverview({ matchday, match, roster }: Props) {
  const isCompleted = match.status === 'completed';
  const gs = match.green_score ?? 0;
  const rs = match.red_score ?? 0;
  const gsForCalc = isCompleted ? gs : 0;
  const rsForCalc = isCompleted ? rs : 0;
  const greenWon = isCompleted && gs > rs;
  const redWon   = isCompleted && rs > gs;

  const mvp = isCompleted
    ? deriveMatchMvp(
        roster.map(r => ({
          player_id: r.player_id, name: r.name, gender: r.gender, team: r.team,
          g: r.g, a: r.a, b: r.b, ta: r.ta, d: r.d, stl: r.stl, c: r.c, pp: r.pp,
        })) satisfies MatchPlayerRow[],
        gs, rs,
      )
    : null;

  return (
    <div className="flex flex-col gap-4">
      <header className="rounded-2xl border-2 border-ink-900 bg-white p-5 shadow-[0_4px_0_var(--color-ink-900)] md:p-6">
        <div className="font-sans text-[11px] font-extrabold uppercase tracking-wider text-ink-500">
          TUẦN {matchday.week_number} · TRẬN {match.match_number} · {formatMatchdayDate(matchday.date)}
        </div>
        <div className="mt-1.5 flex items-baseline gap-4 md:gap-5">
          <ScoreBadge bg="bg-green-500" win={greenWon} value={match.status === 'completed' ? gs : null} />
          <span className="font-display text-2xl font-black italic text-ink-500">vs</span>
          <ScoreBadge bg="bg-red-500" win={redWon} value={match.status === 'completed' ? rs : null} />
        </div>
        <div className="mt-2 font-sans text-xs font-medium text-ink-500">{matchday.venue}</div>
        {mvp && (
          <div className="mt-3 flex items-center gap-2.5">
            <span className="rounded bg-ink-900 px-2 py-0.5 font-sans text-[10px] font-black tracking-wider text-yellow-500">★ MVP</span>
            <Link href={`/dia-thu/${mvp.player_id}`} className="no-underline">
              <span className="font-sans text-sm font-extrabold text-ink-900">
                {roster.find(r => r.player_id === mvp.player_id)?.name}
              </span>
            </Link>
          </div>
        )}
      </header>

      <div className="flex flex-col gap-4 md:flex-row">
        <div className="md:flex-1">
          <TeamTable label="TURTLE" bg="bg-green-500" textColor="text-ink-900" roster={roster.filter(r => r.team === 'green')} matchScores={{ team: gsForCalc, opp: rsForCalc }} mvpId={mvp?.player_id ?? null} />
        </div>
        <div className="md:flex-1">
          <TeamTable label="DRAGON" bg="bg-red-500"   textColor="text-white"   roster={roster.filter(r => r.team === 'red')}   matchScores={{ team: rsForCalc, opp: gsForCalc }} mvpId={mvp?.player_id ?? null} />
        </div>
      </div>
    </div>
  );
}

function ScoreBadge({ bg, win, value }: { bg: string; win: boolean; value: number | null }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className={`h-8 w-8 rounded-full border-2 border-ink-900 ${bg} ${value !== null && !win ? 'opacity-50' : ''}`} />
      <span className={`font-num text-4xl font-black italic tabular-nums ${value !== null && win ? 'text-ink-900' : 'text-ink-500'}`}>
        {value ?? '—'}
      </span>
    </div>
  );
}

function TeamTable({ label, bg, textColor, roster, matchScores, mvpId }: {
  label: string; bg: string; textColor: string;
  roster: RosterEntry[]; matchScores: { team: number; opp: number }; mvpId: string | null;
}) {
  const enriched = roster.map(r => ({
    ...r,
    score: computeMatchScore({
      g: r.g, a: r.a, b: r.b, ta: r.ta, d: r.d, stl: r.stl, c: r.c,
      team_score: matchScores.team, opp_score: matchScores.opp,
    }),
  }));
  const teamWon = matchScores.team > matchScores.opp ? 1 : 0;
  const toTb = (r: typeof enriched[number]): TiebreakerRow => ({
    primary: r.score,
    female: r.gender === 'female',
    w: teamWon,
    pp: r.pp,
    gab: r.g + r.a + r.b,
    taDrop: r.ta + r.d,
    name: r.name,
  });
  enriched.sort((a, b) => compareTiebreaker(toTb(a), toTb(b), ['w']));

  return (
    <div className="overflow-hidden rounded-2xl border border-ink-200 bg-white shadow-[0_4px_0_var(--color-ink-900)]">
      <div className={`flex items-center gap-2.5 border-b-2 border-ink-900 px-4 py-2.5 ${bg}`}>
        <span className="h-3.5 w-3.5 rounded-full border-2 border-ink-900 bg-white" />
        <span className={`font-sans text-[11px] font-extrabold tracking-wider ${textColor}`}>{label}</span>
      </div>
      <div className="overflow-x-auto">
        <div className="min-w-[480px]">
          <div className="grid items-center gap-1.5 border-b border-ink-200 bg-green-050 px-4 py-2.5 font-sans text-[9px] font-extrabold uppercase tracking-wider text-ink-500" style={{ gridTemplateColumns: '20px minmax(0,1fr) 60px 30px 30px 30px 30px 30px 30px 30px' }}>
            <div/>
            <div>Đĩa thủ</div>
            <div className="text-right">Điểm</div>
            <div className="text-right">G</div>
            <div className="text-right">A</div>
            <div className="text-right">B</div>
            <div className="text-right">TA</div>
            <div className="text-right">Dr</div>
            <div className="text-right">STL</div>
            <div className="text-right">PP</div>
          </div>
          {enriched.map(r => (
            <Link key={r.player_id} href={`/dia-thu/${r.player_id}`} className="block no-underline">
              <div className={`grid cursor-pointer items-center gap-1.5 border-b border-ink-100 px-4 py-2.5 ${r.player_id === mvpId ? 'bg-yellow-100' : 'bg-white'}`} style={{ gridTemplateColumns: '20px minmax(0,1fr) 60px 30px 30px 30px 30px 30px 30px 30px' }}>
                <span className="font-sans text-[11px] font-black text-ink-900">{r.player_id === mvpId ? '★' : ''}</span>
                <span className="font-sans text-[13px] font-bold text-ink-900">{r.name}</span>
                <span className="text-right font-num text-[15px] font-black italic tabular-nums text-green-700">{formatScore(r.score)}</span>
                {(['g','a','b','ta','d','stl','pp'] as const).map(k => (
                  <span key={k} className="text-right font-num text-[13px] font-bold tabular-nums text-ink-700">{r[k]}</span>
                ))}
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
