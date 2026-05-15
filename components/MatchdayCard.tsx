import { TeamDot } from './ui/tokens';

type Game = {
  id: number;
  round_number: number;
  date: string;
  green_score: number | null;
  red_score: number | null;
  mvp_name?: string | null;
  status: string;
};

export default function MatchdayCard({ game }: { game: Game }) {
  const done = game.status === 'completed';
  const gs = game.green_score ?? 0;
  const rs = game.red_score ?? 0;
  const greenWon = gs > rs;

  return (
    <article style={{ background: '#fff', border: '1px solid var(--ink-200)', borderRadius: 12, boxShadow: '0 4px 0 var(--ink-900)', padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 11, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--green-700)' }}>
          VÒNG {game.round_number} · {game.date.toUpperCase()}
        </div>
        <span style={{ padding: '3px 8px', border: '1.5px solid var(--ink-300)', borderRadius: 4, fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 9, letterSpacing: '0.14em', color: 'var(--ink-500)', textTransform: 'uppercase' }}>
          {done ? 'KẾT THÚC' : 'SẮP TỚI'}
        </span>
      </div>

      {done ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
          <div style={{ flex: 1, display: 'flex', justifyContent: 'flex-end' }}>
            <span style={{ width: 38, height: 38, borderRadius: 999, background: 'var(--green-500)', border: '2px solid var(--ink-900)', flexShrink: 0, opacity: greenWon ? 1 : 0.35, boxShadow: greenWon ? '0 2px 0 var(--ink-900)' : 'none', display: 'inline-block' }} />
          </div>
          <div style={{ fontFamily: 'var(--font-num)', fontVariantNumeric: 'tabular-nums', fontWeight: 900, fontStyle: 'italic', fontSize: 38, letterSpacing: '-0.025em', lineHeight: 1, display: 'flex', alignItems: 'baseline', gap: 6 }}>
            <span style={{ color: greenWon ? 'var(--ink-900)' : 'var(--ink-500)' }}>{gs}</span>
            <span style={{ color: 'var(--ink-300)', fontStyle: 'normal', fontWeight: 700, fontSize: 24 }}>–</span>
            <span style={{ color: !greenWon ? 'var(--ink-900)' : 'var(--ink-500)' }}>{rs}</span>
          </div>
          <div style={{ flex: 1 }}>
            <span style={{ width: 38, height: 38, borderRadius: 999, background: 'var(--red-500)', border: '2px solid var(--ink-900)', flexShrink: 0, opacity: !greenWon ? 1 : 0.35, boxShadow: !greenWon ? '0 2px 0 var(--ink-900)' : 'none', display: 'inline-block' }} />
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <span style={{ width: 38, height: 38, borderRadius: 999, background: 'var(--green-500)', border: '2px solid var(--ink-900)', display: 'inline-block' }} />
          <span style={{ fontFamily: 'var(--font-display)', fontWeight: 900, fontStyle: 'italic', fontSize: 20, letterSpacing: '-0.02em', color: 'var(--ink-500)' }}>vs</span>
          <span style={{ width: 38, height: 38, borderRadius: 999, background: 'var(--red-500)', border: '2px solid var(--ink-900)', display: 'inline-block' }} />
        </div>
      )}

      {done && game.mvp_name && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, paddingTop: 8, borderTop: '1px dashed var(--ink-200)' }}>
          <span style={{ padding: '3px 8px', background: 'var(--ink-900)', color: 'var(--yellow-500)', borderRadius: 4, fontFamily: 'var(--font-sans)', fontWeight: 900, fontSize: 10, letterSpacing: '0.08em' }}>★ MVP</span>
          <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: 13, color: 'var(--ink-900)' }}>{game.mvp_name}</span>
        </div>
      )}
    </article>
  );
}
