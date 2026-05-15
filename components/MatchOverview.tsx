import { computeMatchScore, formatScore } from '@/lib/scoring';
import { deriveMatchMvp, type MatchPlayerRow } from '@/lib/mvp';

type RosterEntry = {
  player_id: string;
  name: string;
  gender: 'male' | 'female';
  role: string;
  number: number | null;
  team: 'green' | 'red';
  g: number; a: number; b: number; ta: number; d: number; stl: number; pp: number;
};

type Props = {
  matchday: { round_number: number; date: string; venue: string };
  match: { id: number; match_number: number; green_score: number | null; red_score: number | null; status: string };
  roster: RosterEntry[];
};

export default function MatchOverview({ matchday, match, roster }: Props) {
  const gs = match.green_score ?? 0;
  const rs = match.red_score ?? 0;
  const greenWon = match.status === 'completed' && gs > rs;
  const redWon   = match.status === 'completed' && rs > gs;

  const mvp = match.status === 'completed'
    ? deriveMatchMvp(
        roster.map(r => ({
          player_id: r.player_id, gender: r.gender, team: r.team,
          g: r.g, a: r.a, b: r.b, ta: r.ta, d: r.d, stl: r.stl, pp: r.pp,
        })) as MatchPlayerRow[],
        gs, rs,
      )
    : null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <header style={{ background: '#fff', border: '2px solid var(--ink-900)', borderRadius: 16, boxShadow: '0 4px 0 var(--ink-900)', padding: '20px 24px' }}>
        <div style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 11, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--ink-500)' }}>
          VÒNG {matchday.round_number} · TRẬN {match.match_number} · {matchday.date}
        </div>
        <div style={{ marginTop: 6, display: 'flex', alignItems: 'baseline', gap: 18 }}>
          <ScoreBadge color="var(--green-500)" win={greenWon} value={match.status === 'completed' ? gs : null} />
          <span style={{ fontFamily: 'var(--font-display)', fontWeight: 900, fontStyle: 'italic', fontSize: 24, color: 'var(--ink-500)' }}>vs</span>
          <ScoreBadge color="var(--red-500)" win={redWon} value={match.status === 'completed' ? rs : null} />
        </div>
        <div style={{ marginTop: 8, fontFamily: 'var(--font-sans)', fontWeight: 500, fontSize: 12, color: 'var(--ink-500)' }}>{matchday.venue}</div>
        {mvp && (
          <div style={{ marginTop: 12, display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ padding: '3px 8px', background: 'var(--ink-900)', color: 'var(--yellow-500)', borderRadius: 4, fontFamily: 'var(--font-sans)', fontWeight: 900, fontSize: 10, letterSpacing: '0.08em' }}>★ MVP</span>
            <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 14, color: 'var(--ink-900)' }}>
              {roster.find(r => r.player_id === mvp.player_id)?.name}
            </span>
          </div>
        )}
      </header>

      <TeamTable label="GREEN" color="var(--green-500)" textColor="var(--ink-900)" roster={roster.filter(r => r.team === 'green')} matchScores={{ team: gs, opp: rs }} mvpId={mvp?.player_id ?? null} />
      <TeamTable label="RED"   color="var(--red-500)"   textColor="#fff"           roster={roster.filter(r => r.team === 'red')}   matchScores={{ team: rs, opp: gs }} mvpId={mvp?.player_id ?? null} />
    </div>
  );
}

function ScoreBadge({ color, win, value }: { color: string; win: boolean; value: number | null }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <span style={{ width: 32, height: 32, borderRadius: 999, background: color, border: '2px solid var(--ink-900)', opacity: value !== null && !win ? 0.5 : 1 }} />
      <span style={{ fontFamily: 'var(--font-num)', fontVariantNumeric: 'tabular-nums', fontWeight: 900, fontStyle: 'italic', fontSize: 36, color: value !== null && win ? 'var(--ink-900)' : 'var(--ink-500)' }}>
        {value ?? '—'}
      </span>
    </div>
  );
}

function TeamTable({ label, color, textColor, roster, matchScores, mvpId }: {
  label: string; color: string; textColor: string;
  roster: RosterEntry[]; matchScores: { team: number; opp: number }; mvpId: string | null;
}) {
  const enriched = roster.map(r => ({
    ...r,
    score: computeMatchScore({
      g: r.g, a: r.a, b: r.b, ta: r.ta, d: r.d, stl: r.stl,
      team_score: matchScores.team, opp_score: matchScores.opp,
    }),
  }));
  enriched.sort((a, b) => b.score - a.score);

  return (
    <div style={{ background: '#fff', border: '1px solid var(--ink-200)', borderRadius: 14, boxShadow: '0 4px 0 var(--ink-900)', overflow: 'hidden' }}>
      <div style={{ background: color, padding: '10px 16px', borderBottom: '2px solid var(--ink-900)', display: 'flex', alignItems: 'center', gap: 10 }}>
        <span style={{ width: 14, height: 14, borderRadius: 999, background: '#fff', border: '2px solid var(--ink-900)' }} />
        <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 11, letterSpacing: '0.12em', color: textColor }}>{label}</span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '20px minmax(0,1fr) 60px 30px 30px 30px 30px 30px 30px 30px', gap: 6, alignItems: 'center', padding: '10px 16px', background: 'var(--green-050)', borderBottom: '1px solid var(--ink-200)', fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 9, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--ink-500)' }}>
        <div/>
        <div>Đĩa thủ</div>
        <div style={{ textAlign: 'right' }}>Điểm</div>
        <div style={{ textAlign: 'right' }}>G</div>
        <div style={{ textAlign: 'right' }}>A</div>
        <div style={{ textAlign: 'right' }}>B</div>
        <div style={{ textAlign: 'right' }}>TA</div>
        <div style={{ textAlign: 'right' }}>D</div>
        <div style={{ textAlign: 'right' }}>STL</div>
        <div style={{ textAlign: 'right' }}>PP</div>
      </div>
      {enriched.map(r => (
        <div key={r.player_id} style={{ display: 'grid', gridTemplateColumns: '20px minmax(0,1fr) 60px 30px 30px 30px 30px 30px 30px 30px', gap: 6, alignItems: 'center', padding: '10px 16px', borderBottom: '1px solid var(--ink-100)', background: r.player_id === mvpId ? 'var(--yellow-100)' : '#fff' }}>
          <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 900, fontSize: 11, color: 'var(--ink-900)' }}>{r.player_id === mvpId ? '★' : ''}</span>
          <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: 13, color: 'var(--ink-900)' }}>{r.name}</span>
          <span style={{ textAlign: 'right', fontFamily: 'var(--font-num)', fontVariantNumeric: 'tabular-nums', fontWeight: 900, fontStyle: 'italic', fontSize: 15, color: 'var(--green-700)' }}>{formatScore(r.score)}</span>
          {(['g','a','b','ta','d','stl','pp'] as const).map(k => (
            <span key={k} style={{ textAlign: 'right', fontFamily: 'var(--font-num)', fontVariantNumeric: 'tabular-nums', fontWeight: 700, fontSize: 13, color: 'var(--ink-700)' }}>{r[k]}</span>
          ))}
        </div>
      ))}
    </div>
  );
}
