'use client';

import Link from 'next/link';
import { Eyebrow, WLDChip } from './ui/tokens';
import { computeScore, computeMatchScore, formatScore } from '@/lib/scoring';

type SeasonTotals = { name: string; role: string; matches_played: number; g: number; a: number; b: number; ta: number; d: number; stl: number; c: number; pp: number; pd: number; apps_green: number; apps_red: number; w: number; l: number; };
type MatchLog = { match_id: number; week_number: number; match_number: number; date: string; team: 'green' | 'red'; green_score: number | null; red_score: number | null; g: number; a: number; b: number; ta: number; d: number; stl: number; c: number; pp: number; };

export default function PlayerProfile({ totals, log }: { totals: SeasonTotals; log: MatchLog[] }) {
  const score = computeScore(totals);
  const perGame = (n: number) => (n / Math.max(totals.matches_played, 1)).toFixed(1);

  const points = log.map(g => g.g + g.a);
  const maxPt = Math.max(...points, 1);

  return (
    <div className="flex flex-col gap-6">
      <Link href="/" className="inline-flex items-center gap-2 self-start rounded-full border-2 border-ink-900 bg-white px-3 py-1.5 pl-2 font-sans text-xs font-bold text-ink-900 no-underline shadow-[0_2px_0_var(--color-ink-900)]">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
        Quay lại
      </Link>

      <section className="grid items-center gap-5 rounded-2xl border-2 border-ink-900 bg-green-500 p-6 shadow-[0_4px_0_var(--color-ink-900)] md:grid-cols-[1fr_auto] md:gap-7 md:p-8">
        <div className="flex min-w-0 flex-col gap-2">
          <Eyebrow color="var(--color-ink-900)">HỒ SƠ ĐĨA THỦ · {totals.role}</Eyebrow>
          <h1 className="m-0 font-display font-black italic leading-[0.95] tracking-tight text-ink-900" style={{ fontSize: 'clamp(32px, 5vw, 52px)' }}>{totals.name}</h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <RecordBadge wins={totals.w} losses={totals.l} />
          </div>
        </div>
        <div className="flex flex-col items-start gap-1 md:items-end md:text-right">
          <span className="font-num text-[60px] font-black italic leading-[0.85] tracking-tight tabular-nums text-ink-900 md:text-[80px]">{formatScore(score)}</span>
          <span className="font-sans text-[10px] font-extrabold tracking-wider text-ink-900">ĐIỂM · MÙA</span>
          <span className="font-sans text-[11px] font-bold text-ink-900 opacity-70">{totals.matches_played} trận đã đấu</span>
        </div>
      </section>

      <section>
        <div className="mb-3 flex flex-wrap items-baseline gap-3">
          <h2 className="m-0 font-display text-2xl font-black italic tracking-tight md:text-3xl">Cả mùa.</h2>
          <span className="font-sans text-[13px] font-semibold text-ink-500">
            Trung bình {perGame(totals.g)} G · {perGame(totals.a)} A · {perGame(totals.ta)} TA mỗi trận
          </span>
        </div>
        <div className="grid grid-cols-2 gap-3 rounded-xl border border-ink-200 bg-white p-5 shadow-[0_4px_0_var(--color-ink-900)] md:grid-cols-6 md:p-6">
          <SeasonTile label="Goals"   value={totals.g} accent="text-green-700" />
          <SeasonTile label="Assists" value={totals.a} />
          <SeasonTile label="Blocks"  value={totals.b} />
          <SeasonTile label="Drops"   value={totals.d} accent={totals.d > 6 ? 'text-red-500' : undefined} />
          <SeasonTile label="TA"      value={totals.ta} accent={totals.ta > 8 ? 'text-red-500' : undefined} />
          <SeasonTile label="Stalled" value={totals.stl} accent={totals.stl > 2 ? 'text-red-500' : undefined} />
        </div>
      </section>

      {log.length > 0 && (
        <section className="rounded-xl border border-ink-200 bg-white p-5 shadow-[0_4px_0_var(--color-ink-900)] md:p-6">
          <div className="mb-3.5">
            <Eyebrow>GOALS + ASSISTS PER TUẦN</Eyebrow>
            <div className="mt-1 font-sans text-[13px] font-semibold text-ink-500">
              Đỉnh cao: tuần {log.indexOf(log.find(g => (g.g + g.a) === maxPt)!) + 1} · {maxPt} điểm trực tiếp
            </div>
          </div>
          <Sparkline log={log} maxPt={maxPt} />
        </section>
      )}

      <section>
        <div className="mb-3.5 flex flex-wrap items-baseline gap-3">
          <h2 className="m-0 font-display text-2xl font-black italic tracking-tight md:text-3xl">
            Lịch sử trận<span className="text-green-500">.</span>
          </h2>
          <span className="font-sans text-[13px] font-semibold text-ink-500">{log.length} trận · mới nhất trước</span>
        </div>
        <div className="flex flex-col gap-3">
          {[...log].reverse().map((g, i) => <GameHistoryCard key={i} g={g} />)}
        </div>
      </section>
    </div>
  );
}

function RecordBadge({ wins, losses }: { wins: number; losses: number }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full border-2 border-ink-900 bg-white px-2.5 py-1 pl-1.5 font-sans text-[11px] font-extrabold tracking-tight text-ink-900">
      <span className="inline-flex items-center gap-1">
        <span className="inline-flex h-4 w-4 items-center justify-center rounded-full border-[1.5px] border-ink-900 bg-green-500 font-num text-[9px] font-black text-white">W</span>
        {wins}
      </span>
      <span className="text-ink-300">·</span>
      <span className="inline-flex items-center gap-1">
        <span className="inline-flex h-4 w-4 items-center justify-center rounded-full border-[1.5px] border-ink-900 bg-red-500 font-num text-[9px] font-black text-white">L</span>
        {losses}
      </span>
    </span>
  );
}

function SeasonTile({ label, value, accent }: { label: string; value: number; accent?: string }) {
  return (
    <div className="flex flex-col gap-1.5 border-l border-ink-100 pl-3.5">
      <span className={`font-num text-3xl font-black italic leading-none tracking-tight tabular-nums md:text-4xl ${accent || 'text-ink-900'}`}>{value}</span>
      <span className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-500">{label}</span>
    </div>
  );
}

function Sparkline({ log, maxPt }: { log: MatchLog[]; maxPt: number }) {
  const W = 800, H = 110, padX = 14, padY = 12;
  const w = W - padX * 2, h = H - padY * 2;
  const pts = log.map((g, i) => ({
    x: padX + (log.length === 1 ? w / 2 : (i / (log.length - 1)) * w),
    y: padY + h - ((g.g + g.a) / maxPt) * h,
    val: g.g + g.a, md: g.week_number,
  }));
  const d = pts.map((p, i) => (i === 0 ? `M ${p.x} ${p.y}` : `L ${p.x} ${p.y}`)).join(' ');
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full">
      <line x1={padX} x2={W - padX} y1={H - padY} y2={H - padY} stroke="var(--color-ink-200)" strokeWidth="1" />
      <path d={`${d} L ${pts[pts.length - 1].x} ${H - padY} L ${pts[0].x} ${H - padY} Z`} fill="rgba(116,187,1,0.18)" />
      <path d={d} fill="none" stroke="var(--color-green-700)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      {pts.map((pt, i) => (
        <g key={i}>
          <circle cx={pt.x} cy={pt.y} r="6" fill="#fff" stroke="var(--color-ink-900)" strokeWidth="2" />
          <text x={pt.x} y={pt.y - 12} textAnchor="middle" style={{ fontFamily: 'var(--font-num)', fontWeight: 800, fontSize: 13 } as React.CSSProperties} fill="var(--color-ink-900)">{pt.val}</text>
          <text x={pt.x} y={H} textAnchor="middle" style={{ fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: 10 } as React.CSSProperties} fill="var(--color-ink-500)">V{pt.md}</text>
        </g>
      ))}
    </svg>
  );
}

function GameHistoryCard({ g }: { g: MatchLog }) {
  const teamBg = g.team === 'green' ? 'bg-green-500' : 'bg-red-500';
  const oppBg  = g.team === 'green' ? 'bg-red-500'   : 'bg-green-500';
  const myScore   = (g.team === 'green' ? g.green_score : g.red_score) ?? 0;
  const oppScore  = (g.team === 'green' ? g.red_score   : g.green_score) ?? 0;
  const result    = myScore > oppScore ? 'W' : myScore === oppScore ? 'D' : 'L';
  const label     = result === 'W' ? 'THẮNG' : result === 'L' ? 'THUA' : 'HÒA';
  const gameScore = computeMatchScore({
    g: g.g, a: g.a, b: g.b, ta: g.ta, d: g.d, stl: g.stl, c: g.c,
    team_score: g.team === 'green' ? (g.green_score ?? 0) : (g.red_score ?? 0),
    opp_score:  g.team === 'green' ? (g.red_score ?? 0)   : (g.green_score ?? 0),
  });
  const stats = [
    { label: 'G', v: g.g, accent: 'text-green-700' },
    { label: 'A', v: g.a, accent: undefined },
    { label: 'B', v: g.b, accent: undefined },
    { label: 'Dr', v: g.d, accent: g.d > 1 ? 'text-red-500' : undefined },
    { label: 'TA', v: g.ta, accent: g.ta > 2 ? 'text-red-500' : undefined },
    { label: 'STL', v: g.stl, accent: g.stl > 0 ? 'text-red-500' : undefined },
  ];
  return (
    <article className="overflow-hidden rounded-xl border border-ink-200 bg-white shadow-[0_4px_0_var(--color-ink-900)]">
      <div className={`grid items-center gap-3 border-b-2 border-ink-900 px-4 py-3 md:px-5 ${teamBg}`} style={{ gridTemplateColumns: 'auto 1fr auto' }}>
        <span className="rounded bg-ink-900 px-2 py-1 font-sans text-[11px] font-black tracking-wider text-white">TUẦN {g.week_number} · T{g.match_number}</span>
        <div className="flex items-center gap-2 text-ink-900 md:gap-3">
          <span className={`h-5 w-5 shrink-0 rounded-full border-2 border-ink-900 shadow-[0_2px_0_var(--color-ink-900)] ${teamBg}`} />
          <span className="font-display text-base font-black italic tracking-tight">vs</span>
          <span className={`h-5 w-5 shrink-0 rounded-full border-2 border-ink-900 shadow-[0_2px_0_var(--color-ink-900)] ${oppBg}`} />
          <span className="font-num text-sm font-extrabold tabular-nums">{myScore}–{oppScore}</span>
        </div>
        <div className="flex items-center gap-2">
          <WLDChip kind={result} label={label} />
        </div>
      </div>
      <div className="grid px-4 py-3 md:px-5" style={{ gridTemplateColumns: '90px 1fr' }}>
        <div className="flex flex-col items-start gap-1 border-r border-ink-100 pr-3">
          <span className={`font-num text-3xl font-black italic leading-none tracking-tight tabular-nums md:text-4xl ${gameScore >= 0 ? 'text-green-700' : 'text-red-500'}`}>{formatScore(gameScore)}</span>
          <span className="font-sans text-[10px] font-extrabold tracking-wider text-ink-500">ĐIỂM</span>
        </div>
        <div className="grid grid-cols-6 pl-3">
          {stats.map((s, i) => (
            <div key={i} className={`flex flex-col items-start gap-1 px-1.5 ${i === 0 ? '' : 'border-l border-ink-100'}`}>
              <span className={`font-num text-xl font-black italic leading-none tracking-tight tabular-nums md:text-2xl ${s.accent || 'text-ink-900'}`}>{s.v}</span>
              <span className="font-sans text-[10px] font-extrabold tracking-wider text-ink-500">{s.label}</span>
            </div>
          ))}
        </div>
      </div>
    </article>
  );
}
