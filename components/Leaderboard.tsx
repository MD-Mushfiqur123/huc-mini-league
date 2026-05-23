'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { RankChip, ScoreFormula } from './ui/tokens';
import { formatScore } from '@/lib/scoring';
import { sortLeaderboard, type LeaderboardEntry, type RankedEntry } from '@/lib/leaderboard';
import { genderLabel, genderColorClass } from '@/lib/gender';

type LeaderboardRow = LeaderboardEntry & { lastRank?: number };

const COLS = [
  { key: 'g',   label: 'G',   name: 'Goals',         desc: 'Số lần bắt đĩa trong end zone để ghi điểm.' },
  { key: 'a',   label: 'A',   name: 'Assists',       desc: 'Đường chuyền cuối cho đồng đội ghi goal.' },
  { key: 'b',   label: 'B',   name: 'Blocks',        desc: 'Chặn đứng đường chuyền của đối phương.' },
  { key: 'd',   label: 'Dr',  name: 'Drops',         desc: 'Để tuột đĩa khi bắt — pha tấn công bị mất.' },
  { key: 'ta',  label: 'TA',  name: 'Throwaways',    desc: 'Chuyền hỏng — đối phương lấy được đĩa.' },
  { key: 'stl', label: 'STL', name: 'Stalled',       desc: 'Bị đếm hết stall count khi đang cầm đĩa.' },
  { key: 'pp',  label: 'PP',  name: 'Points Played', desc: 'Tổng số points đĩa thủ có mặt trên sân cả mùa.' },
  { key: 'w',   label: 'W',   name: 'Wins',          desc: 'Số trận đội của đĩa thủ thắng. Không cộng điểm.' },
  { key: 'l',   label: 'L',   name: 'Losses',        desc: 'Số trận đội của đĩa thủ thua. Không cộng điểm.' },
] as const;

const ROW_HEIGHT = 64;
const HEAD_HEIGHT = 44;

export default function Leaderboard({ rows, season }: { rows: LeaderboardRow[]; season: string }) {
  const headerScrollRef = useRef<HTMLDivElement>(null);
  const bodyScrollRef = useRef<HTMLDivElement>(null);
  const bodyLeftPaneRef = useRef<HTMLDivElement>(null);
  const [leftPaneWidth, setLeftPaneWidth] = useState<number | null>(null);

  useEffect(() => {
    const h = headerScrollRef.current;
    const b = bodyScrollRef.current;
    if (!h || !b) return;
    let syncing = false;
    const sync = (src: HTMLDivElement, dst: HTMLDivElement) => {
      if (syncing) return;
      syncing = true;
      dst.scrollLeft = src.scrollLeft;
      requestAnimationFrame(() => { syncing = false; });
    };
    const onH = () => sync(h, b);
    const onB = () => sync(b, h);
    h.addEventListener('scroll', onH, { passive: true });
    b.addEventListener('scroll', onB, { passive: true });
    return () => {
      h.removeEventListener('scroll', onH);
      b.removeEventListener('scroll', onB);
    };
  }, []);

  useEffect(() => {
    const el = bodyLeftPaneRef.current;
    if (!el) return;
    const measure = () => setLeftPaneWidth(el.getBoundingClientRect().width);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const ranked: (RankedEntry & { lastRank?: number })[] = sortLeaderboard(rows).map(r => {
    const orig = rows.find(o => o.player_id === r.player_id);
    return { ...r, lastRank: orig?.lastRank };
  });

  const sorted = ranked;

  const leftCols = '36px 44px minmax(0,1fr) 64px';
  const rightCols = `repeat(${COLS.length}, 40px)`;

  const mobileCols = '32px 28px minmax(0,1fr) auto 28px 28px 28px';

  const mobileHeader = (
    <div className="border-b border-ink-200 bg-green-050">
      <div className="grid items-center gap-2 px-4" style={{ gridTemplateColumns: mobileCols, height: 36 }}>
        <div className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-500">#</div>
        <MobileColHeader
          label="±"
          align="center"
          modalTitle="Thay đổi hạng"
          modalBody={<div className="font-sans text-[13px] font-medium leading-snug text-ink-700">Mức thay đổi hạng so với tuần trước. ▲ = lên, ▼ = tụt, — = giữ nguyên hoặc chưa có dữ liệu tuần trước.</div>}
        />
        <div className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-500">Đĩa thủ</div>
        <MobileColHeader label="ĐIỂM" align="right" modalTitle="Công thức điểm" modalBody={<ScoreFormula />} />
        {(['g', 'a', 'b'] as const).map(key => {
          const col = COLS.find(c => c.key === key)!;
          return (
            <MobileColHeader
              key={key}
              label={col.label}
              align="right"
              modalTitle={col.name}
              modalBody={<div className="font-sans text-[13px] font-medium leading-snug text-ink-700">{col.desc}</div>}
            />
          );
        })}
      </div>
    </div>
  );

  const mobileBody = (
    <div>
      {sorted.map((p, i) => {
        const rank = i + 1;
        const delta = p.lastRank !== undefined ? p.lastRank - rank : 0;
        const rowBg = rank <= 3 ? 'bg-green-050' : 'bg-white';
        return (
          <Link key={p.player_id} href={`/dia-thu/${p.player_id}`} className="block no-underline">
            <div className={`grid cursor-pointer items-center gap-2 border-b border-ink-100 px-4 ${rowBg}`} style={{ gridTemplateColumns: mobileCols, height: 56 }}>
              <div><RankChip rank={rank} /></div>
              <RankMovement delta={delta} showDelta={p.lastRank !== undefined} />
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="truncate font-sans text-sm font-bold tracking-tight text-ink-900">{p.name}</span>
                <span className={`font-sans text-[10px] font-bold uppercase tracking-wider ${genderColorClass(p.gender)}`}>{genderLabel(p.gender)}</span>
              </div>
              <div className={`text-right font-num text-[20px] font-black italic leading-none tabular-nums ${rank === 1 ? 'text-green-700' : 'text-ink-900'}`}>{formatScore(p.score)}</div>
              <div className="text-right font-num text-[14px] font-bold tabular-nums text-ink-700">{p.g}</div>
              <div className="text-right font-num text-[14px] font-bold tabular-nums text-ink-700">{p.a}</div>
              <div className="text-right font-num text-[14px] font-bold tabular-nums text-ink-700">{p.b}</div>
            </div>
          </Link>
        );
      })}
    </div>
  );

  return (
    <section className="overflow-clip rounded-2xl border border-ink-200 bg-white shadow-[0_4px_0_var(--color-ink-900)]">
      <div className="flex items-end justify-between gap-4 border-b-2 border-ink-900 bg-green-500 px-5 py-4 md:px-6">
        <div>
          <div className="font-sans text-[11px] font-extrabold uppercase tracking-wider text-ink-900">{season} · KING & QUEEN</div>
          <h1 className="mt-1 font-display text-3xl font-black italic leading-none tracking-tight text-white md:text-4xl">
            Bảng xếp hạng<span className="text-ink-900">.</span>
          </h1>
        </div>
        <div className="flex shrink-0 gap-2">
          <span className="rounded-full border-2 border-ink-900 bg-white px-3 py-1.5 font-sans text-[11px] font-extrabold uppercase tracking-wider text-ink-900">{rows.length} ĐĨA THỦ</span>
          <span className="hidden rounded-full border-2 border-ink-900 bg-ink-900 px-3 py-1.5 font-sans text-[11px] font-extrabold uppercase tracking-wider text-yellow-500 md:inline">★ MVP RACE</span>
        </div>
      </div>

      <div className="md:hidden">
        {mobileHeader}
        {mobileBody}
      </div>

      <div className="sticky top-[68px] z-[5] hidden border-b border-ink-200 bg-green-050 md:flex">
        <div className="shrink-0 border-r border-ink-200" style={{ width: leftPaneWidth ?? undefined }}>
          <div className="grid items-center gap-2 px-5 font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-500 md:px-6" style={{ gridTemplateColumns: leftCols, height: HEAD_HEIGHT }}>
            <div>#</div>
            <MovementColHeader />
            <div>Đĩa thủ</div>
            <ScoreColHeader />
          </div>
        </div>
        <div ref={headerScrollRef} className="min-w-0 flex-1 overflow-x-auto overscroll-x-contain md:overflow-x-clip [&::-webkit-scrollbar]:hidden [scrollbar-width:none]">
          <div style={{ minWidth: 'fit-content' }}>
            <div className="grid items-center gap-2 px-3 font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-500" style={{ gridTemplateColumns: rightCols, height: HEAD_HEIGHT }}>
              {COLS.map(c => (
                <ColHeader key={c.key} col={c} />
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="hidden md:flex">
        <div ref={bodyLeftPaneRef} className="shrink-0 border-r border-ink-200">
          {sorted.map((p, i) => {
            const rank = i + 1;
            const delta = p.lastRank !== undefined ? p.lastRank - rank : 0;
            const rowBg = rank <= 3 ? 'bg-green-050' : 'bg-white';
            return (
              <Link key={p.player_id} href={`/dia-thu/${p.player_id}`} className="block no-underline">
                <div className={`huc-row grid cursor-pointer items-center gap-2 border-b border-ink-100 px-5 md:px-6 ${rowBg}`} style={{ gridTemplateColumns: leftCols, height: ROW_HEIGHT }}>
                  <div><RankChip rank={rank} /></div>
                  <RankMovement delta={delta} showDelta={p.lastRank !== undefined} />
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <span className="truncate font-sans text-sm font-bold tracking-tight text-ink-900">{p.name}</span>
                    <span className={`font-sans text-[10px] font-bold uppercase tracking-wider ${genderColorClass(p.gender)}`}>{genderLabel(p.gender)}</span>
                  </div>
                  <div className={`text-right font-num text-[22px] font-black italic leading-none tabular-nums ${rank === 1 ? 'text-green-700' : 'text-ink-900'}`}>{formatScore(p.score)}</div>
                </div>
              </Link>
            );
          })}
        </div>

        <div ref={bodyScrollRef} className="min-w-0 flex-1 overflow-x-auto overscroll-x-contain md:overflow-x-clip">
          <div style={{ minWidth: 'fit-content' }}>
            {sorted.map((p, i) => {
              const rank = i + 1;
              const rowBg = rank <= 3 ? 'bg-green-050' : 'bg-white';
              return (
                <Link key={p.player_id} href={`/dia-thu/${p.player_id}`} className="block no-underline">
                  <div className={`huc-row grid cursor-pointer items-center gap-2 border-b border-ink-100 px-3 ${rowBg}`} style={{ gridTemplateColumns: rightCols, height: ROW_HEIGHT }}>
                    {COLS.map(c => {
                      const v = (p as unknown as Record<string, number>)[c.key] ?? 0;
                      return (
                        <div
                          key={c.key}
                          className="text-right font-num text-[15px] font-bold tabular-nums text-ink-700"
                        >{v}</div>
                      );
                    })}
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </div>

      <div className="flex flex-col items-start justify-between gap-1 bg-green-050 px-5 py-3.5 font-sans text-xs font-medium text-ink-500 md:flex-row md:items-center md:px-6">
        <span>Dữ liệu cập nhật sau mỗi trận</span>
        <span>Nhấn vào hàng → hồ sơ đĩa thủ</span>
      </div>
    </section>
  );
}

function RankMovement({ delta, showDelta }: { delta: number; showDelta: boolean }) {
  if (!showDelta || delta === 0) return <div className="flex justify-center font-num text-sm font-extrabold text-ink-300">—</div>;
  const climbed = delta > 0;
  const cls = climbed ? 'bg-green-100 text-green-700 border-green-700' : 'bg-red-100 text-red-600 border-red-600';
  const icon = climbed ? '▲' : '▼';
  const title = climbed ? `Lên ${delta} hạng so với tuần trước` : `Tụt ${Math.abs(delta)} hạng so với tuần trước`;
  return (
    <div className="flex justify-center" title={title}>
      <span className={`inline-flex items-center gap-0.5 rounded border px-1.5 py-0.5 font-num text-xs font-black italic ${cls}`}>
        <span className="text-[10px] not-italic">{icon}</span>
        <span>{Math.abs(delta)}</span>
      </span>
    </div>
  );
}

type Coords = { top: number; right: number };

function useInfoTooltip() {
  const ref = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<Coords | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  function show() {
    if (!ref.current) return;
    const r = ref.current.getBoundingClientRect();
    setCoords({ top: r.bottom + 8, right: window.innerWidth - r.right });
  }
  function hide() { setCoords(null); }
  function openMobile(e: React.MouseEvent) { e.stopPropagation(); setMobileOpen(true); }
  function closeMobile() { setMobileOpen(false); }
  return { ref, coords, show, hide, mobileOpen, openMobile, closeMobile };
}

const TIP_PANEL = 'fixed z-[100] hidden min-w-[200px] rounded-[10px] border-2 border-ink-900 bg-white px-3.5 py-3 shadow-[0_6px_24px_-8px_rgba(15,20,16,0.25),0_2px_0_var(--color-ink-900)] md:block';

function isDesktopViewport() {
  return typeof window !== 'undefined' && window.matchMedia('(min-width: 48rem)').matches;
}

function MobileInfoModal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50 px-4 md:hidden"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-sm rounded-2xl border-2 border-ink-900 bg-white p-4 shadow-[0_4px_0_var(--color-ink-900)]"
        onClick={e => e.stopPropagation()}
      >
        <div className="mb-2 font-sans text-[12px] font-black uppercase tracking-wider text-ink-900">{title}</div>
        {children}
        <button
          type="button"
          onClick={onClose}
          className="mt-4 w-full rounded-lg border-2 border-ink-900 bg-ink-900 px-3 py-2 font-sans text-[11px] font-extrabold uppercase tracking-wider text-yellow-500"
        >
          Đóng
        </button>
      </div>
    </div>
  );
}

function MovementColHeader() {
  const tip = useInfoTooltip();
  const description = 'Mức thay đổi hạng so với tuần trước. ▲ = lên, ▼ = tụt, — = giữ nguyên hoặc chưa có dữ liệu tuần trước.';
  function handleClick(e: React.MouseEvent) {
    if (isDesktopViewport()) return;
    e.stopPropagation();
    tip.openMobile(e);
  }
  return (
    <div ref={tip.ref} className="relative flex items-center justify-center" onMouseEnter={tip.show} onMouseLeave={tip.hide}>
      <button
        type="button"
        onClick={handleClick}
        aria-label="Mức thay đổi hạng"
        className="cursor-pointer border-0 bg-transparent p-0 font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-500 outline-none"
      >
        ±
      </button>
      {tip.coords && (
        <div className={TIP_PANEL} style={{ top: tip.coords.top, right: tip.coords.right }}>
          <span className="absolute -top-2 right-3.5 h-3 w-3 rotate-45 border-l-2 border-t-2 border-ink-900 bg-white" />
          <div className="font-sans text-[11px] font-black uppercase tracking-wider text-ink-900">Thay đổi hạng</div>
          <div className="mt-1 font-sans text-[11px] font-medium leading-snug text-ink-700">{description}</div>
        </div>
      )}
      {tip.mobileOpen && (
        <MobileInfoModal title="Thay đổi hạng" onClose={tip.closeMobile}>
          <div className="font-sans text-[13px] font-medium leading-snug text-ink-700">{description}</div>
        </MobileInfoModal>
      )}
    </div>
  );
}

function ScoreColHeader() {
  const tip = useInfoTooltip();
  function handleClick(e: React.MouseEvent) {
    if (isDesktopViewport()) return;
    e.stopPropagation();
    tip.openMobile(e);
  }
  return (
    <div ref={tip.ref} className="relative flex items-center justify-end" onMouseEnter={tip.show} onMouseLeave={tip.hide}>
      <button onClick={handleClick} className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-dashed border-ink-500 bg-transparent px-2 py-1 font-sans text-[10px] font-black tracking-wider text-ink-900">
        ĐIỂM
      </button>
      {tip.coords && (
        <div className={TIP_PANEL} style={{ top: tip.coords.top, right: tip.coords.right }}>
          <div className="absolute -top-2 right-5 h-3 w-3 rotate-45 border-l-2 border-t-2 border-ink-900 bg-white" />
          <ScoreFormula />
        </div>
      )}
      {tip.mobileOpen && (
        <MobileInfoModal title="Công thức điểm" onClose={tip.closeMobile}>
          <ScoreFormula />
        </MobileInfoModal>
      )}
    </div>
  );
}

function ColHeader({ col }: { col: (typeof COLS)[number] }) {
  const tip = useInfoTooltip();
  function handleClick(e: React.MouseEvent) {
    if (isDesktopViewport()) return;
    e.stopPropagation();
    tip.openMobile(e);
  }
  return (
    <div ref={tip.ref} className="relative flex items-center justify-end" onMouseEnter={tip.show} onMouseLeave={tip.hide}>
      <button onClick={handleClick} aria-label={col.name} className="flex cursor-pointer items-center justify-end gap-1 rounded bg-transparent px-1.5 py-1 text-right font-sans text-[10px] font-extrabold tracking-wider text-ink-500">
        {col.label}
      </button>
      {tip.coords && (
        <div className={TIP_PANEL} style={{ top: tip.coords.top, right: tip.coords.right }}>
          <span className="absolute -top-2 right-3.5 h-3 w-3 rotate-45 border-l-2 border-t-2 border-ink-900 bg-white" />
          <div className="font-sans text-[11px] font-black uppercase tracking-wider text-ink-900">{col.name}</div>
          <div className="mt-1 font-sans text-[11px] font-medium leading-snug text-ink-700">{col.desc}</div>
        </div>
      )}
      {tip.mobileOpen && (
        <MobileInfoModal title={col.name} onClose={tip.closeMobile}>
          <div className="font-sans text-[13px] font-medium leading-snug text-ink-700">{col.desc}</div>
        </MobileInfoModal>
      )}
    </div>
  );
}

function MobileColHeader({
  label,
  align,
  modalTitle,
  modalBody,
}: {
  label: React.ReactNode;
  align: 'left' | 'center' | 'right';
  modalTitle: string;
  modalBody: React.ReactNode;
}) {
  const tip = useInfoTooltip();
  function handleClick(e: React.MouseEvent) {
    if (isDesktopViewport()) return;
    e.stopPropagation();
    tip.openMobile(e);
  }
  const justify = align === 'left' ? 'justify-start' : align === 'center' ? 'justify-center' : 'justify-end';
  const textAlign = align === 'left' ? 'text-left' : align === 'center' ? 'text-center' : 'text-right';
  return (
    <div className={`flex items-center ${justify}`}>
      <button
        type="button"
        onClick={handleClick}
        aria-label={modalTitle}
        className={`cursor-pointer border-0 bg-transparent p-0 font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-500 outline-none ${textAlign}`}
      >
        {label}
      </button>
      {tip.mobileOpen && (
        <MobileInfoModal title={modalTitle} onClose={tip.closeMobile}>
          {modalBody}
        </MobileInfoModal>
      )}
    </div>
  );
}
