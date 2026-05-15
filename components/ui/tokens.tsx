// Shared presentational atoms — mirrors _helpers.jsx from the prototype.

import React from 'react';

export function RankChip({ rank }: { rank: number }) {
  const p =
    rank === 1 ? { bg: 'var(--yellow-500)', fg: 'var(--ink-900)', bd: 'var(--ink-900)', sh: 'var(--ink-900)' } :
    rank === 2 ? { bg: '#fff',              fg: 'var(--ink-900)', bd: 'var(--ink-900)', sh: 'var(--ink-900)' } :
    rank === 3 ? { bg: 'var(--ink-900)',    fg: '#fff',           bd: 'var(--ink-900)', sh: 'var(--ink-900)' } :
                 { bg: 'var(--green-100)',  fg: 'var(--ink-700)', bd: 'var(--ink-300)', sh: 'var(--ink-300)' };
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
      width: 32, height: 32, borderRadius: 999,
      background: p.bg, color: p.fg,
      border: `2px solid ${p.bd}`,
      boxShadow: `0 2px 0 ${p.sh}`,
      fontFamily: 'var(--font-num)', fontWeight: 900, fontStyle: 'italic', fontSize: 15,
      fontVariantNumeric: 'tabular-nums',
    }}>{rank}</span>
  );
}

export function WLDChip({ kind, label }: { kind: 'W' | 'L' | 'D'; label: string }) {
  const p =
    kind === 'W' ? { bg: 'var(--green-500)', fg: '#fff' } :
    kind === 'L' ? { bg: 'var(--red-500)',   fg: '#fff' } :
                   { bg: 'var(--yellow-500)', fg: 'var(--ink-900)' };
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
      minWidth: 22, height: 22, padding: '0 6px',
      borderRadius: 4, background: p.bg, color: p.fg,
      border: '2px solid var(--ink-900)',
      fontFamily: 'var(--font-sans)', fontWeight: 900, fontSize: 11,
    }}>{label}</span>
  );
}

export function Eyebrow({ children, color }: { children: React.ReactNode; color?: string }) {
  return (
    <div style={{
      fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 11,
      letterSpacing: '0.14em', textTransform: 'uppercase',
      color: color || 'var(--green-700)',
    }}>{children}</div>
  );
}

export function TeamDot({ team, size = 14 }: { team: 'green' | 'red'; size?: number }) {
  return (
    <span style={{
      display: 'inline-block',
      width: size, height: size, borderRadius: 999,
      background: team === 'green' ? 'var(--green-500)' : 'var(--red-500)',
      border: '1.5px solid var(--ink-900)', flexShrink: 0,
    }} />
  );
}

export function ScoreFormula() {
  const Token = ({ children, kind }: { children: React.ReactNode; kind: 'pos' | 'neg' | 'neutral' }) => {
    const palette = { pos: { bg: 'var(--green-100)', fg: 'var(--green-700)' }, neg: { bg: 'var(--red-100)', fg: 'var(--red-600)' }, neutral: { bg: 'var(--ink-100)', fg: 'var(--ink-700)' } };
    const p = palette[kind];
    return <span style={{ display: 'inline-flex', alignItems: 'center', padding: '3px 7px', borderRadius: 5, background: p.bg, color: p.fg, fontFamily: 'var(--font-num)', fontWeight: 800, fontSize: 12 }}>{children}</span>;
  };
  const Sym = ({ children }: { children: React.ReactNode }) => (
    <span style={{ fontFamily: 'var(--font-num)', fontWeight: 800, fontSize: 13, color: 'var(--ink-700)', padding: '0 2px' }}>{children}</span>
  );
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, minWidth: 280 }}>
      <div>
        <div style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 10, letterSpacing: '0.14em', color: 'var(--ink-500)', textTransform: 'uppercase' }}>CÔNG THỨC TÍNH ĐIỂM</div>
        <div style={{ marginTop: 8, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 4, rowGap: 6 }}>
          <Token kind="pos">PD</Token><Sym>÷</Sym><Sym>2</Sym>
          <Sym>+</Sym><Token kind="pos">A</Token>
          <Sym>+</Sym><Token kind="pos">G</Token>
          <Sym>+</Sym><Token kind="pos">B</Token>
          <Sym>−</Sym><Token kind="neg">(T+D)</Token><Sym>÷</Sym><Sym>2</Sym>
          <Sym>−</Sym><Token kind="neg">STL</Token>
        </div>
      </div>
      <div style={{ fontFamily: 'var(--font-sans)', fontSize: 12, lineHeight: 1.5, color: 'var(--ink-500)' }}>
        <strong style={{ color: 'var(--ink-900)' }}>PD</strong> = tổng (điểm đội − điểm đối thủ) qua các trận đã đấu.<br/>
        <strong style={{ color: 'var(--ink-900)' }}>B</strong> = blocks (chặn chuyền). <strong style={{ color: 'var(--ink-900)' }}>D</strong> = drops (rơi đĩa khi bắt).
      </div>
    </div>
  );
}
