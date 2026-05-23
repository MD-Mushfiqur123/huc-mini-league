import Link from 'next/link';
import { formatMatchdayDateShort } from '@/lib/date';

type MatchSummary = {
  id: number;
  match_number: number;
  green_score: number | null;
  red_score: number | null;
  status: 'upcoming' | 'completed' | 'cancelled';
  mvp_player_id: string | null;
  mvp_name: string | null;
};

type MatchdaySummary = {
  id: number;
  week_number: number;
  date: string;
  status: 'upcoming' | 'completed' | 'postponed' | 'cancelled';
  matches: MatchSummary[];
};

export default function MatchdayCard({ matchday }: { matchday: MatchdaySummary }) {
  const isCompleted = matchday.status === 'completed';
  const label = labelForStatus(matchday.status);

  return (
    <article className="flex flex-col gap-3 rounded-xl border border-ink-200 bg-white p-4 shadow-[0_4px_0_var(--color-ink-900)] md:p-5">
      <div className="flex items-center justify-between">
        <div className="font-sans text-[11px] font-extrabold uppercase tracking-wider text-green-700">
          TUẦN {matchday.week_number} · {formatMatchdayDateShort(matchday.date).toUpperCase()}
        </div>
        <span
          className={`rounded border-[1.5px] px-2 py-0.5 font-sans text-[9px] font-extrabold uppercase tracking-wider ${
            isCompleted ? 'border-green-700 text-green-700' : 'border-ink-300 text-ink-500'
          }`}
        >
          {label}
        </span>
      </div>

      {matchday.matches.map(m => <MatchRow key={m.id} match={m} />)}

      {isCompleted && (
        <div className="flex flex-col gap-1.5 border-t border-dashed border-ink-200 pt-2">
          {matchday.matches.filter(m => m.status === 'completed' && m.mvp_name && m.mvp_player_id).map(m => (
            <div key={m.id} className="flex items-center gap-2.5">
              <span className="rounded bg-ink-900 px-2 py-0.5 font-sans text-[10px] font-black tracking-wider text-yellow-500">★ MVP T{m.match_number}</span>
              <Link href={`/dia-thu/${m.mvp_player_id}`} className="no-underline">
                <span className="font-sans text-[13px] font-bold text-ink-900">{m.mvp_name}</span>
              </Link>
            </div>
          ))}
        </div>
      )}
    </article>
  );
}

function MatchRow({ match }: { match: MatchSummary }) {
  if (match.status === 'cancelled') {
    return (
      <div className="flex items-center gap-2.5 opacity-40">
        <span className="font-sans text-[10px] font-extrabold tracking-wider text-ink-500">T{match.match_number}</span>
        <span className="h-[22px] w-[22px] rounded-full border-2 border-ink-900 bg-green-500" />
        <span className="font-display text-lg font-black italic text-ink-500">vs</span>
        <span className="h-[22px] w-[22px] rounded-full border-2 border-ink-900 bg-red-500" />
      </div>
    );
  }
  if (match.status !== 'completed' || match.green_score === null || match.red_score === null) {
    return (
      <Link href={`/tran-dau/${match.id}`} className="flex items-center gap-2.5 no-underline text-inherit">
        <span className="font-sans text-[10px] font-extrabold tracking-wider text-ink-500">T{match.match_number}</span>
        <span className="h-[22px] w-[22px] rounded-full border-2 border-ink-900 bg-green-500" />
        <span className="font-display text-lg font-black italic text-ink-500">vs</span>
        <span className="h-[22px] w-[22px] rounded-full border-2 border-ink-900 bg-red-500" />
      </Link>
    );
  }
  const greenWon = match.green_score > match.red_score;
  return (
    <Link href={`/tran-dau/${match.id}`} className="flex flex-wrap items-center gap-3 no-underline text-inherit">
      <span className="font-sans text-[10px] font-extrabold tracking-wider text-ink-500">T{match.match_number}</span>
      <span className={`h-7 w-7 rounded-full border-2 border-ink-900 bg-green-500 ${greenWon ? '' : 'opacity-40'}`} />
      <span className="flex items-baseline gap-1 font-num text-[22px] font-black italic leading-none tabular-nums">
        <span className={greenWon ? 'text-ink-900' : 'text-ink-500'}>{match.green_score}</span>
        <span className="text-base font-bold not-italic text-ink-300">–</span>
        <span className={!greenWon ? 'text-ink-900' : 'text-ink-500'}>{match.red_score}</span>
      </span>
      <span className={`h-7 w-7 rounded-full border-2 border-ink-900 bg-red-500 ${!greenWon ? '' : 'opacity-40'}`} />
    </Link>
  );
}

function labelForStatus(s: string): string {
  switch (s) {
    case 'completed': return 'KẾT THÚC';
    case 'upcoming':  return 'CHƯA ĐẤU';
    case 'postponed': return 'HOÃN';
    case 'cancelled': return 'HỦY';
    default: return s.toUpperCase();
  }
}
