type MatchSummary = {
  id: number;
  match_number: number;
  green_score: number | null;
  red_score: number | null;
  status: 'upcoming' | 'completed' | 'cancelled';
  mvp_name: string | null;
};

type MatchdaySummary = {
  id: number;
  round_number: number;
  date: string;
  status: 'upcoming' | 'completed' | 'postponed' | 'cancelled';
  matches: MatchSummary[];
};

export default function MatchdayCard({ matchday }: { matchday: MatchdaySummary }) {
  const isCompleted = matchday.status === 'completed';
  const label = labelForStatus(matchday.status);

  return (
    <article style={{ background: '#fff', border: '1px solid var(--ink-200)', borderRadius: 12, boxShadow: '0 4px 0 var(--ink-900)', padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 11, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--green-700)' }}>
          VÒNG {matchday.round_number} · {matchday.date.toUpperCase()}
        </div>
        <span style={{ padding: '3px 8px', border: '1.5px solid var(--ink-300)', borderRadius: 4, fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 9, letterSpacing: '0.14em', color: 'var(--ink-500)', textTransform: 'uppercase' }}>
          {label}
        </span>
      </div>

      {matchday.matches.map(m => <MatchRow key={m.id} match={m} />)}

      {isCompleted && (
        <div style={{ paddingTop: 8, borderTop: '1px dashed var(--ink-200)', display: 'flex', flexDirection: 'column', gap: 6 }}>
          {matchday.matches.filter(m => m.status === 'completed' && m.mvp_name).map(m => (
            <div key={m.id} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ padding: '3px 8px', background: 'var(--ink-900)', color: 'var(--yellow-500)', borderRadius: 4, fontFamily: 'var(--font-sans)', fontWeight: 900, fontSize: 10, letterSpacing: '0.08em' }}>★ MVP T{m.match_number}</span>
              <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: 13, color: 'var(--ink-900)' }}>{m.mvp_name}</span>
            </div>
          ))}
        </div>
      )}
    </article>
  );
}

function MatchRow({ match }: { match: MatchSummary }) {
  if (match.status !== 'completed' || match.green_score === null || match.red_score === null) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, opacity: match.status === 'cancelled' ? 0.4 : 1 }}>
        <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 10, letterSpacing: '0.12em', color: 'var(--ink-500)' }}>T{match.match_number}</span>
        <span style={{ width: 22, height: 22, borderRadius: 999, background: 'var(--green-500)', border: '2px solid var(--ink-900)' }} />
        <span style={{ fontFamily: 'var(--font-display)', fontWeight: 900, fontStyle: 'italic', fontSize: 18, color: 'var(--ink-500)' }}>vs</span>
        <span style={{ width: 22, height: 22, borderRadius: 999, background: 'var(--red-500)', border: '2px solid var(--ink-900)' }} />
      </div>
    );
  }
  const greenWon = match.green_score > match.red_score;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
      <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 10, letterSpacing: '0.12em', color: 'var(--ink-500)' }}>T{match.match_number}</span>
      <span style={{ width: 28, height: 28, borderRadius: 999, background: 'var(--green-500)', border: '2px solid var(--ink-900)', opacity: greenWon ? 1 : 0.4 }} />
      <span style={{ fontFamily: 'var(--font-num)', fontVariantNumeric: 'tabular-nums', fontWeight: 900, fontStyle: 'italic', fontSize: 22, lineHeight: 1, display: 'flex', alignItems: 'baseline', gap: 4 }}>
        <span style={{ color: greenWon ? 'var(--ink-900)' : 'var(--ink-500)' }}>{match.green_score}</span>
        <span style={{ color: 'var(--ink-300)', fontStyle: 'normal', fontWeight: 700, fontSize: 16 }}>–</span>
        <span style={{ color: !greenWon ? 'var(--ink-900)' : 'var(--ink-500)' }}>{match.red_score}</span>
      </span>
      <span style={{ width: 28, height: 28, borderRadius: 999, background: 'var(--red-500)', border: '2px solid var(--ink-900)', opacity: !greenWon ? 1 : 0.4 }} />
    </div>
  );
}

function labelForStatus(s: string): string {
  switch (s) {
    case 'completed': return 'KẾT THÚC';
    case 'upcoming':  return 'SẮP TỚI';
    case 'postponed': return 'HOÃN';
    case 'cancelled': return 'HỦY';
    default: return s.toUpperCase();
  }
}
