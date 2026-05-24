'use client';

import { useId } from 'react';
import Link from 'next/link';
import { Eyebrow, WLDChip } from './ui/tokens';
import { computeScore, computeMatchScore, formatScore } from '@/lib/scoring';
import { genderLabel, genderColorClass } from '@/lib/gender';

type SeasonTotals = { name: string; role: string; gender: 'male' | 'female'; matches_played: number; g: number; a: number; b: number; ta: number; d: number; stl: number; c: number; pp: number; pd: number; apps_green: number; apps_red: number; w: number; l: number; };
type MatchLog = { match_id: number; week_number: number; match_number: number; date: string; team: 'green' | 'red'; green_score: number | null; red_score: number | null; g: number; a: number; b: number; ta: number; d: number; stl: number; c: number; pp: number; };

export default function PlayerProfile({ totals, log }: { totals: SeasonTotals; log: MatchLog[] }) {
  const score = computeScore(totals);
  const perGame = (n: number) => (n / Math.max(totals.matches_played, 1)).toFixed(1);
  const percent = (n: number, total: number) => `${Math.round((n / Math.max(total, 1)) * 100)}%`;

  const weeklyScores = (() => {
    const byWeek = new Map<number, number>();
    for (const m of log) {
      const ms = computeMatchScore({
        g: m.g, a: m.a, b: m.b, ta: m.ta, d: m.d, stl: m.stl, c: m.c,
        team_score: m.team === 'green' ? (m.green_score ?? 0) : (m.red_score ?? 0),
        opp_score:  m.team === 'green' ? (m.red_score ?? 0)   : (m.green_score ?? 0),
      });
      byWeek.set(m.week_number, (byWeek.get(m.week_number) ?? 0) + ms);
    }
    return [...byWeek.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([week, val]) => ({ week, val }));
  })();
  const peakWeek = weeklyScores.length
    ? weeklyScores.reduce((best, cur) => (cur.val > best.val ? cur : best), weeklyScores[0])
    : null;

  return (
    <div className="flex flex-col gap-6">
      <Link href="/" className="inline-flex items-center gap-2 self-start rounded-full border-2 border-ink-900 bg-white px-3 py-1.5 pl-2 font-sans text-xs font-bold text-ink-900 no-underline shadow-[0_2px_0_var(--color-ink-900)]">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
        Quay lại
      </Link>

      <section className="grid items-center gap-5 rounded-2xl border-2 border-ink-900 bg-green-500 p-6 shadow-[0_4px_0_var(--color-ink-900)] md:grid-cols-[1fr_auto] md:gap-7 md:p-8">
        <div className="flex min-w-0 flex-col gap-2">
          <Eyebrow color="var(--color-ink-900)">HỒ SƠ ĐĨA THỦ · {totals.role}</Eyebrow>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="m-0 font-display font-black italic leading-[0.95] tracking-tight text-ink-900" style={{ fontSize: 'clamp(32px, 5vw, 52px)' }}>{totals.name}</h1>
            <span className={`shrink-0 rounded-full border-2 border-ink-900 bg-white px-3 py-1 font-sans text-[11px] font-extrabold uppercase tracking-wider shadow-[0_2px_0_var(--color-ink-900)] ${genderColorClass(totals.gender)}`}>
              {genderLabel(totals.gender)}
            </span>
          </div>
        </div>
        <div className="flex flex-col items-start gap-1 md:items-end md:text-right">
          <span className="font-num text-[60px] font-black italic leading-[0.85] tracking-tight tabular-nums text-ink-900 md:text-[80px]">{formatScore(score)}</span>
          <span className="font-sans text-[10px] font-extrabold tracking-wider text-ink-900">ĐIỂM · MÙA</span>
          <span className="font-sans text-[11px] font-bold text-ink-900 opacity-70">{totals.matches_played} trận đã đấu</span>
        </div>
      </section>

      <section>
        <div className="mb-3.5 flex flex-wrap items-baseline gap-3">
          <h2 className="m-0 font-display text-2xl font-black italic tracking-tight md:text-3xl">
            Cả mùa<span className="text-green-500">.</span>
          </h2>
          <span className="font-sans text-[13px] font-semibold text-ink-500">avg tính trên số trận</span>
        </div>
        <div className="grid grid-cols-3 gap-3 rounded-xl border border-ink-200 bg-white p-5 shadow-[0_4px_0_var(--color-ink-900)] md:p-6">
          <SeasonTile label="Wins"    value={totals.w}   meta={percent(totals.w, totals.matches_played)}   accent="text-green-700" />
          <SeasonTile label="Losses"  value={totals.l}   meta={percent(totals.l, totals.matches_played)}   accent="text-red-500" />
          <SeasonTile label="PP"      value={totals.pp}  meta={`${perGame(totals.pp)} avg`} />
          <SeasonTile label="Goals"   value={totals.g}   meta={`${perGame(totals.g)} avg`}   accent="text-green-700" />
          <SeasonTile label="Assists" value={totals.a}   meta={`${perGame(totals.a)} avg`} />
          <SeasonTile label="Blocks"  value={totals.b}   meta={`${perGame(totals.b)} avg`} />
          <SeasonTile label="Throwaways" value={totals.ta}  meta={`${perGame(totals.ta)} avg`}  accent={totals.ta > 8 ? 'text-red-500' : undefined} />
          <SeasonTile label="Stalled" value={totals.stl} meta={`${perGame(totals.stl)} avg`} accent={totals.stl > 2 ? 'text-red-500' : undefined} />
          <SeasonTile label="Drops"   value={totals.d}   meta={`${perGame(totals.d)} avg`}   accent={totals.d > 6 ? 'text-red-500' : undefined} />
        </div>
      </section>

      {weeklyScores.length > 0 && peakWeek && (
        <section>
          <div className="mb-3.5 flex flex-wrap items-baseline gap-3">
            <h2 className="m-0 font-display text-2xl font-black italic tracking-tight md:text-3xl">
              Điểm hàng tuần<span className="text-green-500">.</span>
            </h2>
            <span className="font-sans text-[13px] font-semibold text-ink-500">Đỉnh cao: tuần {peakWeek.week} · {formatScore(peakWeek.val)} điểm</span>
          </div>
          <div className="rounded-xl border border-ink-200 bg-white p-5 shadow-[0_4px_0_var(--color-ink-900)] md:p-6">
            <Sparkline pts={weeklyScores} />
          </div>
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

function SeasonTile({ label, value, meta, accent }: { label: string; value: number; meta?: string; accent?: string }) {
  return (
    <div className="flex flex-col gap-1.5 border-l border-ink-100 pl-3.5">
      <span className={`font-num text-3xl font-black italic leading-none tracking-tight tabular-nums md:text-4xl ${accent || 'text-ink-900'}`}>{value}</span>
      <div className="flex flex-col gap-0.5">
        <span className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-500">{label}</span>
        {meta !== undefined && (
          <span className="font-sans text-[10px] normal-case font-bold tracking-wide text-ink-300">({meta})</span>
        )}
      </div>
    </div>
  );
}

function Sparkline({ pts }: { pts: { week: number; val: number }[] }) {
  const uid = useId();
  const W = 800, H = 128, padX = 14, padTop = 28, padBottom = 22;
  const w = W - padX * 2, h = H - padTop - padBottom;
  const ymin = Math.min(...pts.map(p => p.val), 0);
  const ymax = Math.max(...pts.map(p => p.val), 0.5);
  const range = Math.max(ymax - ymin, 0.0001);
  const yFor = (val: number) => padTop + h - ((val - ymin) / range) * h;
  const zeroY = yFor(0);
  const dots = pts.map((p, i) => ({
    x: padX + (pts.length === 1 ? w / 2 : (i / (pts.length - 1)) * w),
    y: yFor(p.val),
    val: p.val, week: p.week,
  }));
  const d = dots.map((p, i) => (i === 0 ? `M ${p.x} ${p.y}` : `L ${p.x} ${p.y}`)).join(' ');
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full">
      <defs>
        <clipPath id={`clipAbove-${uid}`}>
          <rect x="0" y="0" width={W} height={zeroY} />
        </clipPath>
        <clipPath id={`clipBelow-${uid}`}>
          <rect x="0" y={zeroY} width={W} height={H - zeroY} />
        </clipPath>
      </defs>
      <line x1={padX} x2={W - padX} y1={zeroY} y2={zeroY} stroke="var(--color-ink-200)" strokeWidth="1" />
      <path
        d={`${d} L ${dots[dots.length - 1].x} ${zeroY} L ${dots[0].x} ${zeroY} Z`}
        fill="rgba(116,187,1,0.18)"
        clipPath={`url(#clipAbove-${uid})`}
      />
      <path
        d={`${d} L ${dots[dots.length - 1].x} ${zeroY} L ${dots[0].x} ${zeroY} Z`}
        fill="rgba(239,68,68,0.18)"
        clipPath={`url(#clipBelow-${uid})`}
      />
      <path
        d={d}
        fill="none"
        stroke="var(--color-green-700)"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
        clipPath={`url(#clipAbove-${uid})`}
      />
      <path
        d={d}
        fill="none"
        stroke="var(--color-red-500)"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
        clipPath={`url(#clipBelow-${uid})`}
      />
      {dots.map((pt, i) => (
        <g key={i}>
          <circle cx={pt.x} cy={pt.y} r="6" fill="#fff" stroke={pt.val < 0 ? 'var(--color-red-500)' : 'var(--color-ink-900)'} strokeWidth="2" />
          <text x={pt.x} y={pt.y - 12} textAnchor="middle" style={{ fontFamily: 'var(--font-num)', fontWeight: 800, fontSize: 13 } as React.CSSProperties} fill={pt.val < 0 ? 'var(--color-red-500)' : 'var(--color-ink-900)'}>{formatScore(pt.val)}</text>
          <text x={pt.x} y={H} textAnchor="middle" style={{ fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: 10 } as React.CSSProperties} fill="var(--color-ink-500)">W{pt.week}</text>
        </g>
      ))}
    </svg>
  );
}

function GameHistoryCard({ g }: { g: MatchLog }) {
  const myScore   = (g.team === 'green' ? g.green_score : g.red_score) ?? 0;
  const oppScore  = (g.team === 'green' ? g.red_score   : g.green_score) ?? 0;
  const result: 'W' | 'L' | 'D' = myScore > oppScore ? 'W' : myScore === oppScore ? 'D' : 'L';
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
    { label: 'PP', v: g.pp, accent: undefined },
  ];
  return (
    <Link href={`/tran-dau/${g.match_id}`} className="block overflow-hidden rounded-xl border border-ink-200 bg-white no-underline text-inherit shadow-[0_4px_0_var(--color-ink-900)]">
      <div
        className={`grid items-center gap-3 border-b-2 border-ink-900 px-4 py-3 md:px-5 ${
          result === 'W' ? 'bg-green-100' : result === 'L' ? 'bg-red-100' : 'bg-yellow-100'
        }`}
        style={{ gridTemplateColumns: 'auto 1fr auto' }}
      >
        <span className="rounded bg-ink-900 px-2 py-1 font-sans text-[11px] font-black tracking-wider text-white">TUẦN {g.week_number} · T{g.match_number}</span>
        <div className="flex items-center justify-center text-ink-900">
          <span className="font-num text-sm font-extrabold tabular-nums">{myScore}–{oppScore}</span>
        </div>
        <div className="flex items-center gap-2">
          <WLDChip kind={result} label={result} />
        </div>
      </div>
      <div className="grid px-4 py-3 md:px-5" style={{ gridTemplateColumns: '90px 1fr' }}>
        <div className="flex flex-col items-start gap-1 border-r border-ink-100 pr-3">
          <span className={`font-num text-3xl font-black italic leading-none tracking-tight tabular-nums md:text-4xl ${gameScore >= 0 ? 'text-green-700' : 'text-red-500'}`}>{formatScore(gameScore)}</span>
          <span className="font-sans text-[10px] font-extrabold tracking-wider text-ink-500">ĐIỂM</span>
        </div>
        <div className="grid grid-cols-7 pl-3">
          {stats.map((s, i) => (
            <div key={i} className={`flex flex-col items-start gap-1 px-1.5 ${i === 0 ? '' : 'border-l border-ink-100'}`}>
              <span className={`font-num text-xl font-black italic leading-none tracking-tight tabular-nums md:text-2xl ${s.accent || 'text-ink-900'}`}>{s.v}</span>
              <span className="font-sans text-[10px] font-extrabold tracking-wider text-ink-500">{s.label}</span>
            </div>
          ))}
        </div>
      </div>
    </Link>
  );
}
