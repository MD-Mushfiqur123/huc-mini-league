'use client';

import Link from 'next/link';
import { Eyebrow, WLDChip, ScoreFormula } from './ui/tokens';
import { computeScore, computeGameScore, formatScore } from '@/lib/scoring';

type SeasonTotals = {
  name: string; role: string; gp: number;
  g: number; a: number; b: number; d: number; t: number; stl: number; pp: number; pd: number;
  apps_green: number; apps_red: number;
};

type GameLog = {
  matchday_id: number; round_number: number; date: string;
  team: string; green_score: number | null; red_score: number | null;
  g: number; a: number; b: number; d: number; t: number; stl: number; pp: number; is_mvp: number;
};

export default function PlayerProfile({ totals, log }: { totals: SeasonTotals; log: GameLog[] }) {
  const score = computeScore(totals);
  const perGame = (n: number) => (n / Math.max(totals.gp, 1)).toFixed(1);

  const points = log.map(g => g.g + g.a);
  const maxPt = Math.max(...points, 1);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Back button */}
      <Link href="/" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '6px 12px 6px 8px', borderRadius: 999, border: '2px solid var(--ink-900)', background: '#fff', boxShadow: '0 2px 0 var(--ink-900)', fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: 12, color: 'var(--ink-900)', textDecoration: 'none', alignSelf: 'flex-start' }}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
        Quay lại
      </Link>

      {/* Hero */}
      <section style={{ background: 'var(--green-500)', border: '2px solid var(--ink-900)', borderRadius: 16, boxShadow: '0 4px 0 var(--ink-900)', padding: '28px 32px', display: 'grid', gridTemplateColumns: '1fr auto', gap: 28, alignItems: 'center' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
          <Eyebrow color="var(--ink-900)">HỒ SƠ ĐĨA THỦ · {totals.role}</Eyebrow>
          <h1 style={{ margin: 0, fontFamily: 'var(--font-display)', fontWeight: 900, fontStyle: 'italic', fontSize: 'clamp(32px, 5vw, 52px)', letterSpacing: '-0.025em', color: 'var(--ink-900)', lineHeight: 0.95 }}>{totals.name}</h1>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 6 }}>
            <AppearanceBadge green={totals.apps_green} red={totals.apps_red} />
          </div>
        </div>
        <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-end' }}>
          <span style={{ fontFamily: 'var(--font-num)', fontWeight: 900, fontStyle: 'italic', fontSize: 80, lineHeight: 0.85, letterSpacing: '-0.03em', color: 'var(--ink-900)', fontVariantNumeric: 'tabular-nums' }}>{formatScore(score)}</span>
          <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 10, letterSpacing: '0.14em', color: 'var(--ink-900)' }}>ĐIỂM · MÙA</span>
          <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: 11, color: 'var(--ink-900)', opacity: 0.7 }}>{totals.gp} trận đã đấu</span>
        </div>
      </section>

      {/* Season tiles */}
      <section>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginBottom: 12 }}>
          <h2 style={{ margin: 0, fontFamily: 'var(--font-display)', fontWeight: 900, fontStyle: 'italic', fontSize: 28, letterSpacing: '-0.02em' }}>Cả mùa.</h2>
          <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 600, fontSize: 13, color: 'var(--ink-500)' }}>
            Trung bình {perGame(totals.g)} G · {perGame(totals.a)} A · {perGame(totals.t)} T mỗi trận
          </span>
        </div>
        <div style={{ background: '#fff', border: '1px solid var(--ink-200)', borderRadius: 12, boxShadow: '0 4px 0 var(--ink-900)', padding: '20px 24px', display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 12 }}>
          <SeasonTile label="Goals"   value={totals.g} accent="var(--green-700)" />
          <SeasonTile label="Assists" value={totals.a} />
          <SeasonTile label="Blocks"  value={totals.b} />
          <SeasonTile label="Drops"   value={totals.d} accent={totals.d > 6 ? 'var(--red-500)' : undefined} />
          <SeasonTile label="Turns"   value={totals.t} accent={totals.t > 8 ? 'var(--red-500)' : undefined} />
          <SeasonTile label="Stalled" value={totals.stl} accent={totals.stl > 2 ? 'var(--red-500)' : undefined} />
        </div>
      </section>

      {/* Sparkline */}
      {log.length > 0 && (
        <section style={{ background: '#fff', border: '1px solid var(--ink-200)', borderRadius: 12, boxShadow: '0 4px 0 var(--ink-900)', padding: '18px 24px' }}>
          <div style={{ marginBottom: 14 }}>
            <Eyebrow>GOALS + ASSISTS PER VÒNG</Eyebrow>
            <div style={{ fontFamily: 'var(--font-sans)', fontWeight: 600, fontSize: 13, color: 'var(--ink-500)', marginTop: 4 }}>
              Đỉnh cao: vòng {log.indexOf(log.find(g => (g.g + g.a) === maxPt)!) + 1} · {maxPt} điểm trực tiếp
            </div>
          </div>
          <Sparkline log={log} maxPt={maxPt} />
        </section>
      )}

      {/* Game history */}
      <section>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginBottom: 14 }}>
          <h2 style={{ margin: 0, fontFamily: 'var(--font-display)', fontWeight: 900, fontStyle: 'italic', fontSize: 32, letterSpacing: '-0.025em' }}>
            Lịch sử trận<span style={{ color: 'var(--green-500)' }}>.</span>
          </h2>
          <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 600, fontSize: 13, color: 'var(--ink-500)' }}>{log.length} trận · mới nhất trước</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {[...log].reverse().map((g, i) => <GameHistoryCard key={i} g={g} />)}
        </div>
      </section>
    </div>
  );
}

function AppearanceBadge({ green, red }: { green: number; red: number }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '4px 10px 4px 6px', background: '#fff', border: '2px solid var(--ink-900)', borderRadius: 999, fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 11, letterSpacing: '0.04em', color: 'var(--ink-900)' }}>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
        <span style={{ width: 10, height: 10, borderRadius: 999, background: 'var(--green-500)', border: '1.5px solid var(--ink-900)' }} />
        {green}×
      </span>
      <span style={{ color: 'var(--ink-300)' }}>·</span>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
        <span style={{ width: 10, height: 10, borderRadius: 999, background: 'var(--red-500)', border: '1.5px solid var(--ink-900)' }} />
        {red}×
      </span>
    </span>
  );
}

function SeasonTile({ label, value, accent }: { label: string; value: number; accent?: string }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, borderLeft: '1px solid var(--ink-100)', paddingLeft: 14 }}>
      <span style={{ fontFamily: 'var(--font-num)', fontVariantNumeric: 'tabular-nums', fontWeight: 900, fontStyle: 'italic', fontSize: 36, lineHeight: 1, letterSpacing: '-0.02em', color: accent || 'var(--ink-900)' }}>{value}</span>
      <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 10, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--ink-500)' }}>{label}</span>
    </div>
  );
}

function Sparkline({ log, maxPt }: { log: GameLog[]; maxPt: number }) {
  const W = 800, H = 110, padX = 14, padY = 12;
  const w = W - padX * 2, h = H - padY * 2;
  const pts = log.map((g, i) => ({
    x: padX + (log.length === 1 ? w / 2 : (i / (log.length - 1)) * w),
    y: padY + h - ((g.g + g.a) / maxPt) * h,
    val: g.g + g.a, md: g.round_number,
  }));
  const d = pts.map((p, i) => (i === 0 ? `M ${p.x} ${p.y}` : `L ${p.x} ${p.y}`)).join(' ');
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
      <line x1={padX} x2={W - padX} y1={H - padY} y2={H - padY} stroke="var(--ink-200)" strokeWidth="1" />
      <path d={`${d} L ${pts[pts.length - 1].x} ${H - padY} L ${pts[0].x} ${H - padY} Z`} fill="rgba(116,187,1,0.18)" />
      <path d={d} fill="none" stroke="var(--green-700)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      {pts.map((pt, i) => (
        <g key={i}>
          <circle cx={pt.x} cy={pt.y} r="6" fill="#fff" stroke="var(--ink-900)" strokeWidth="2" />
          <text x={pt.x} y={pt.y - 12} textAnchor="middle" style={{ fontFamily: 'var(--font-num)', fontWeight: 800, fontSize: 13 } as React.CSSProperties} fill="var(--ink-900)">{pt.val}</text>
          <text x={pt.x} y={H} textAnchor="middle" style={{ fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: 10 } as React.CSSProperties} fill="var(--ink-500)">V{pt.md}</text>
        </g>
      ))}
    </svg>
  );
}

function GameHistoryCard({ g }: { g: GameLog }) {
  const teamColor = g.team === 'green' ? 'var(--green-500)' : 'var(--red-500)';
  const oppColor  = g.team === 'green' ? 'var(--red-500)'   : 'var(--green-500)';
  const myScore   = (g.team === 'green' ? g.green_score : g.red_score) ?? 0;
  const oppScore  = (g.team === 'green' ? g.red_score   : g.green_score) ?? 0;
  const result    = myScore > oppScore ? 'W' : myScore === oppScore ? 'D' : 'L';
  const label     = result === 'W' ? 'THẮNG' : result === 'L' ? 'THUA' : 'HÒA';
  const gameScore = computeGameScore({ teamPts: myScore, oppPts: oppScore, g: g.g, a: g.a, b: g.b, d: g.d, t: g.t, stl: g.stl });
  const stats = [
    { label: 'G', v: g.g, accent: 'var(--green-700)' },
    { label: 'A', v: g.a },
    { label: 'B', v: g.b },
    { label: 'D', v: g.d, accent: g.d > 1 ? 'var(--red-500)' : undefined },
    { label: 'T', v: g.t, accent: g.t > 2 ? 'var(--red-500)' : undefined },
    { label: 'STL', v: g.stl, accent: g.stl > 0 ? 'var(--red-500)' : undefined },
  ];
  return (
    <article style={{ background: '#fff', border: '1px solid var(--ink-200)', borderRadius: 12, boxShadow: '0 4px 0 var(--ink-900)', overflow: 'hidden' }}>
      <div style={{ background: teamColor, borderBottom: '2px solid var(--ink-900)', padding: '12px 20px', display: 'grid', gridTemplateColumns: 'auto 1fr auto', gap: 16, alignItems: 'center' }}>
        <span style={{ padding: '4px 10px', background: 'var(--ink-900)', color: '#fff', borderRadius: 4, fontFamily: 'var(--font-sans)', fontWeight: 900, fontSize: 11, letterSpacing: '0.14em' }}>VÒNG {g.round_number}</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, color: 'var(--ink-900)' }}>
          <span style={{ width: 22, height: 22, borderRadius: 999, background: teamColor, border: '2px solid var(--ink-900)', boxShadow: '0 2px 0 var(--ink-900)', flexShrink: 0 }} />
          <span style={{ fontFamily: 'var(--font-display)', fontWeight: 900, fontStyle: 'italic', fontSize: 18, letterSpacing: '-0.02em' }}>vs</span>
          <span style={{ width: 22, height: 22, borderRadius: 999, background: oppColor, border: '2px solid var(--ink-900)', boxShadow: '0 2px 0 var(--ink-900)', flexShrink: 0 }} />
          <span style={{ fontFamily: 'var(--font-num)', fontWeight: 800, fontVariantNumeric: 'tabular-nums', fontSize: 16 }}>{myScore}–{oppScore}</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {g.is_mvp === 1 && <span style={{ padding: '4px 10px', background: 'var(--yellow-500)', color: 'var(--ink-900)', border: '2px solid var(--ink-900)', borderRadius: 999, fontFamily: 'var(--font-sans)', fontWeight: 900, fontSize: 11 }}>★ MVP</span>}
          <WLDChip kind={result} label={label} />
        </div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '120px 1fr', padding: '14px 20px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 4, paddingRight: 16, borderRight: '1px solid var(--ink-100)' }}>
          <span style={{ fontFamily: 'var(--font-num)', fontVariantNumeric: 'tabular-nums', fontWeight: 900, fontStyle: 'italic', fontSize: 40, lineHeight: 1, letterSpacing: '-0.025em', color: gameScore >= 0 ? 'var(--green-700)' : 'var(--red-500)' }}>{formatScore(gameScore)}</span>
          <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 10, letterSpacing: '0.14em', color: 'var(--ink-500)' }}>ĐIỂM</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', paddingLeft: 16 }}>
          {stats.map((s, i) => (
            <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 4, padding: '0 8px', borderLeft: i === 0 ? 'none' : '1px solid var(--ink-100)' }}>
              <span style={{ fontFamily: 'var(--font-num)', fontVariantNumeric: 'tabular-nums', fontWeight: 900, fontStyle: 'italic', fontSize: 26, lineHeight: 1, letterSpacing: '-0.02em', color: s.accent || 'var(--ink-900)' }}>{s.v}</span>
              <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 10, letterSpacing: '0.14em', color: 'var(--ink-500)' }}>{s.label}</span>
            </div>
          ))}
        </div>
      </div>
    </article>
  );
}
