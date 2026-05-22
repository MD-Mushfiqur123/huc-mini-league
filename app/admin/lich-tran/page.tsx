import { requireAdmin } from '@/lib/auth';
import { getActiveSeason, getMatchdays, getMatchesForMatchday } from '@/lib/db';
import { AdminChip, SectionHead } from '@/components/admin/AdminShell';
import { EmptyDetailPane } from '@/components/admin/ListRail';
import { formatMatchdayDate } from '@/lib/date';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

export default async function SchedulePage() {
  await requireAdmin();
  const season = getActiveSeason();
  const matchdays = season ? getMatchdays(season.id) : [];
  const upcoming = matchdays.filter(m => m.status === 'upcoming').sort((a, b) => a.week_number - b.week_number);
  const past = matchdays.filter(m => m.status === 'completed').sort((a, b) => a.week_number - b.week_number);
  const isFull = !!season && matchdays.length >= season.total_weeks;

  const matchCounts = new Map(
    matchdays.map(m => {
      const matches = getMatchesForMatchday(m.id);
      return [m.id, { done: matches.filter(x => x.status === 'completed').length, total: matches.length, list: matches }];
    })
  );

  return (
    <>
      <div className="px-4 pt-5 lg:hidden">
        <div className="mb-4 flex items-end justify-between">
          <SectionHead
            eyebrow={season ? `MÙA ${season.number} · ${matchdays.length}/${season.total_weeks} TUẦN ĐÃ TẠO` : 'CHƯA CÓ MÙA'}
            title="Lịch trận"
          />
          {isFull ? (
            <div
              aria-disabled="true"
              title={season ? `Mùa đã đủ ${season.total_weeks} tuần` : undefined}
              aria-label={season ? `Mùa đã đủ ${season.total_weeks} tuần` : 'Không thể thêm tuần'}
              className="flex h-[38px] w-[38px] cursor-not-allowed items-center justify-center rounded-full border-2 border-ink-300 bg-ink-100 text-ink-500"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="M12 5v14M5 12h14"/></svg>
            </div>
          ) : (
            <Link
              href="/admin/lich-tran/them"
              className="flex h-[38px] w-[38px] cursor-pointer items-center justify-center rounded-full border-2 border-ink-900 bg-ink-900 text-yellow-500 shadow-[0_2px_0_var(--color-ink-900)]"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="M12 5v14M5 12h14"/></svg>
            </Link>
          )}
        </div>

        {upcoming.length > 0 && (
          <>
            <div className="mb-2.5 font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-500">SẮP TỚI</div>
            {upcoming.slice(0, 1).map(m => (
              <Link
                key={m.id}
                href={`/admin/lich-tran/${m.id}/sua`}
                className="mb-3 block rounded-2xl border-2 border-ink-900 bg-green-500 p-4 text-white no-underline shadow-[0_4px_0_var(--color-ink-900)]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-sans text-[9px] font-extrabold uppercase tracking-wider text-ink-900">SẮP TỚI</div>
                    <div className="mt-1.5 font-display text-3xl font-black italic leading-none tracking-tight">Tuần {m.week_number}</div>
                  </div>
                  <AdminChip variant="paper">CHỈNH SỬA</AdminChip>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2.5">
                  <div>
                    <div className="font-sans text-[9px] font-extrabold uppercase tracking-wider opacity-70">NGÀY</div>
                    <div className="mt-1 font-num text-xl font-extrabold italic leading-none">{formatMatchdayDate(m.date)}</div>
                  </div>
                  <div>
                    <div className="font-sans text-[9px] font-extrabold uppercase tracking-wider opacity-70">GIỜ</div>
                    <div className="mt-1 font-num text-xl font-extrabold italic leading-none">{m.time}</div>
                  </div>
                  <div className="col-span-2">
                    <div className="font-sans text-[9px] font-extrabold uppercase tracking-wider opacity-70">SÂN</div>
                    <div className="mt-1 font-sans text-[15px] font-extrabold">{m.venue}</div>
                  </div>
                </div>
              </Link>
            ))}
            {upcoming.slice(1).map(m => {
              const counts = matchCounts.get(m.id);
              return (
                <Link
                  key={m.id}
                  href={`/admin/lich-tran/${m.id}/sua`}
                  className="mb-2.5 flex items-center gap-3 rounded-xl border border-ink-200 bg-white px-3.5 py-3 no-underline shadow-[0_2px_0_var(--color-ink-900)]"
                >
                  <div className="flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-lg border-[1.5px] border-ink-200 bg-green-050">
                    <span className="font-sans text-[7px] font-extrabold tracking-wider text-ink-500">TUẦN</span>
                    <span className="font-num text-lg font-black italic leading-none text-ink-900">{m.week_number}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-sans text-sm font-extrabold text-ink-900">{counts?.done ?? 0}/{counts?.total ?? 0} trận</div>
                  </div>
                  <AdminChip variant="soft">SẮP</AdminChip>
                </Link>
              );
            })}
            <div className="mb-3" />
          </>
        )}

        {past.length > 0 && (
          <>
            <div className="mt-1 mb-2.5 flex items-baseline justify-between">
              <span className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-500">ĐÃ DIỄN RA</span>
              <span className="font-sans text-[11px] font-bold text-ink-500">{past.length} tuần</span>
            </div>
            {past.map(m => {
              const counts = matchCounts.get(m.id);
              const matches = counts?.list ?? [];
              return (
                <div key={m.id} className="mb-2.5 flex items-center gap-3 rounded-xl border border-ink-200 bg-white px-3.5 py-3 shadow-[0_2px_0_var(--color-ink-900)]">
                  <div className="flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-lg border-[1.5px] border-ink-200 bg-green-050">
                    <span className="font-sans text-[7px] font-extrabold tracking-wider text-ink-500">TUẦN</span>
                    <span className="font-num text-lg font-black italic leading-none text-ink-900">{m.week_number}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-sans text-sm font-extrabold text-ink-900">{counts?.done ?? 0}/{counts?.total ?? 0} trận</div>
                    <div className="mt-0.5 flex flex-col gap-0.5">
                      {matches.map(mt => (
                        <div key={mt.id} className="flex items-center gap-1.5">
                          <span className="font-sans text-[9px] font-extrabold text-ink-500">T{mt.match_number}</span>
                          <span className="h-2 w-2 rounded-full border-[1.5px] border-ink-900 bg-green-500" />
                          <span className="font-num text-[13px] font-extrabold italic text-ink-700">
                            {mt.green_score ?? '—'}–{mt.red_score ?? '—'}
                          </span>
                          <span className="h-2 w-2 rounded-full border-[1.5px] border-ink-900 bg-red-500" />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </>
        )}

        {matchdays.length === 0 && (
          <div className="px-5 py-10 text-center font-sans text-sm font-bold text-ink-500">
            Chưa có tuần đấu nào. Nhấn + để tạo mới.
          </div>
        )}
      </div>

      <EmptyDetailPane>Chọn tuần đấu từ danh sách bên trái.</EmptyDetailPane>
    </>
  );
}
