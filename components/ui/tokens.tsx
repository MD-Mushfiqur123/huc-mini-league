import React from 'react';

export function RankChip({ rank }: { rank: number }) {
  const cls =
    rank === 1 ? 'bg-yellow-500 text-ink-900 border-ink-900 shadow-[0_2px_0_var(--color-ink-900)]' :
    rank === 2 ? 'bg-white text-ink-900 border-ink-900 shadow-[0_2px_0_var(--color-ink-900)]' :
    rank === 3 ? 'bg-ink-900 text-white border-ink-900 shadow-[0_2px_0_var(--color-ink-900)]' :
                 'bg-green-100 text-ink-700 border-ink-300 shadow-[0_2px_0_var(--color-ink-300)]';
  return (
    <span className={`inline-flex h-8 w-8 items-center justify-center rounded-full border-2 font-num text-[15px] font-black italic tabular-nums ${cls}`}>
      {rank}
    </span>
  );
}

export function WLDChip({ kind, label }: { kind: 'W' | 'L' | 'D'; label: string }) {
  const cls =
    kind === 'W' ? 'bg-green-500 text-white' :
    kind === 'L' ? 'bg-red-500 text-white' :
                   'bg-yellow-500 text-ink-900';
  return (
    <span className={`inline-flex h-[22px] min-w-[22px] items-center justify-center rounded border-2 border-ink-900 px-1.5 font-sans text-[11px] font-black ${cls}`}>
      {label}
    </span>
  );
}

export function Eyebrow({ children, color }: { children: React.ReactNode; color?: string }) {
  return (
    <div className="font-sans text-[11px] font-extrabold uppercase tracking-wider" style={color ? { color } : { color: 'var(--color-green-700)' }}>
      {children}
    </div>
  );
}

export function TeamDot({ team, size = 14 }: { team: 'green' | 'red'; size?: number }) {
  return (
    <span
      className={`inline-block shrink-0 rounded-full border-[1.5px] border-ink-900 ${team === 'green' ? 'bg-green-500' : 'bg-red-500'}`}
      style={{ width: size, height: size }}
    />
  );
}

export function ScoreFormula() {
  const Token = ({ children, kind }: { children: React.ReactNode; kind: 'pos' | 'neg' | 'neutral' }) => {
    const cls = kind === 'pos' ? 'bg-green-100 text-green-700' : kind === 'neg' ? 'bg-red-100 text-red-600' : 'bg-ink-100 text-ink-700';
    return <span className={`inline-flex items-center rounded px-2 py-0.5 font-num text-xs font-extrabold ${cls}`}>{children}</span>;
  };
  const Sym = ({ children }: { children: React.ReactNode }) => (
    <span className="px-0.5 font-num text-[13px] font-extrabold text-ink-700">{children}</span>
  );
  return (
    <div className="flex min-w-[280px] flex-col gap-2.5">
      <div>
        <div className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-500">CÔNG THỨC TÍNH ĐIỂM</div>
        <div className="mt-2 flex flex-wrap items-center gap-x-1 gap-y-1.5">
          <Token kind="pos">PD</Token><Sym>÷</Sym><Sym>2</Sym>
          <Sym>+</Sym><Token kind="pos">A</Token>
          <Sym>+</Sym><Token kind="pos">G</Token>
          <Sym>+</Sym><Token kind="pos">B</Token>
          <Sym>−</Sym><Token kind="neg">(T+D)</Token><Sym>÷</Sym><Sym>2</Sym>
          <Sym>−</Sym><Token kind="neg">STL</Token>
        </div>
      </div>
      <div className="font-sans text-xs leading-relaxed text-ink-500">
        <strong className="text-ink-900">PD</strong> = tổng (điểm đội − điểm đối thủ) qua các trận đã đấu.<br/>
        <strong className="text-ink-900">B</strong> = blocks (chặn chuyền). <strong className="text-ink-900">D</strong> = drops (rơi đĩa khi bắt).
      </div>
    </div>
  );
}
