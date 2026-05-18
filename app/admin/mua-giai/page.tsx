import { requireAdmin } from '@/lib/auth';
import { getActiveSeason, getAllSeasons, getMatchdays } from '@/lib/db';
import { AdminShell, SectionHead, AdminChip } from '@/components/admin/AdminShell';
import SeasonActions from './SeasonActions';

export const dynamic = 'force-dynamic';

export default async function SeasonsPage() {
  await requireAdmin();
  const active  = getActiveSeason();
  const all     = getAllSeasons();
  const archived = all.filter(s => !s.is_active);
  const matchdays = active ? getMatchdays(active.id) : [];
  const completed = matchdays.filter(m => m.status === 'completed').length;

  return (
    <AdminShell>
      <div className="px-4 pt-5 lg:px-6">
        <SectionHead eyebrow="QUẢN LÝ MÙA" title="Mùa giải" />

        {!active ? (
          <div>
            <div className="relative mb-5 overflow-hidden rounded-2xl border-2 border-dashed border-ink-900 bg-paper p-5">
              <div aria-hidden className="pointer-events-none absolute top-3.5 -right-3.5 origin-top-right rotate-90 whitespace-nowrap select-none font-num text-[13px] font-black italic tracking-[0.3em] text-ink-200">1 · 2 · 3 · 4 · 5 · 6 · …</div>
              <div className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-500">SẴN SÀNG</div>
              <h2 className="m-0 mt-1 font-display text-[64px] font-black italic leading-[0.9] tracking-tight text-ink-300">Mùa <span className="text-ink-900">0</span></h2>
              <div className="mt-1.5 font-sans text-xs font-bold text-ink-500">Chưa khởi động · sẽ thành <strong className="text-green-700">Mùa 1</strong> khi bạn bắt đầu.</div>
              <div className="mt-4 h-3.5 rounded-full border-2 border-dashed border-ink-300 bg-white" />
            </div>
            <div className="mb-5 rounded-2xl border-2 border-ink-900 bg-green-500 p-4 text-white shadow-[0_4px_0_var(--color-ink-900)]">
              <div className="flex items-start gap-3">
                <div className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-md bg-ink-900">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--color-green-500)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8" fill="currentColor" stroke="none"/></svg>
                </div>
                <div className="flex-1">
                  <div className="font-display text-xl font-black italic leading-none tracking-tight">Khởi động Mùa 1.</div>
                  <div className="mt-1 font-sans text-xs font-semibold leading-snug opacity-95">Đặt tên, số vòng, ngày bắt đầu.</div>
                  <div className="mt-3">
                    <SeasonActions nextNumber={1} />
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="relative mb-5 overflow-hidden rounded-2xl border-2 border-ink-900 bg-white p-5 shadow-[0_4px_0_var(--color-ink-900)]">
            <div className="absolute right-3.5 top-3.5"><AdminChip variant="green">ĐANG DIỄN RA</AdminChip></div>
            <div className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-green-700">HIỆN TẠI</div>
            <h2 className="m-0 mt-1 font-display text-[56px] font-black italic leading-[0.9] tracking-tight text-ink-900">Mùa <span className="text-green-500">{active.number}</span></h2>
            <div className="mt-4 grid grid-cols-2 gap-1">
              <div>
                <div className="font-num text-2xl font-black italic leading-none text-ink-900">{completed}<span className="font-bold text-ink-300">/{active.total_rounds}</span></div>
                <div className="mt-1 font-sans text-[9px] font-extrabold uppercase tracking-wider text-ink-500">VÒNG</div>
              </div>
              <div>
                <div className="font-num text-2xl font-black italic leading-none text-ink-900">{active.started_at}</div>
                <div className="mt-1 font-sans text-[9px] font-extrabold uppercase tracking-wider text-ink-500">BẮT ĐẦU</div>
              </div>
            </div>
            <div className="mt-4">
              <div className="relative h-3.5 overflow-hidden rounded-full border-2 border-ink-900 bg-green-050">
                <div className={`absolute inset-y-0 left-0 bg-green-500 ${completed < active.total_rounds ? 'border-r-2 border-ink-900' : ''}`} style={{ width: `${Math.min(100, (completed / active.total_rounds) * 100)}%` }} />
              </div>
              <div className="mt-1.5 flex justify-between font-sans text-[11px] font-bold text-ink-500">
                <span>Còn {active.total_rounds - completed} vòng nữa</span>
              </div>
            </div>
            <div className="mt-4">
              <SeasonActions nextNumber={active.number + 1} />
            </div>
          </div>
        )}

        {archived.length > 0 && (
          <>
            <div className="mb-2.5 font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-500">ĐÃ LƯU TRỮ · {archived.length} MÙA</div>
            {archived.map(s => (
              <div key={s.id} className="mb-2.5 flex items-center gap-3 rounded-xl border border-ink-200 bg-white px-3.5 py-3 shadow-[0_2px_0_var(--color-ink-900)]">
                <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-lg border-[1.5px] border-ink-300 bg-ink-100">
                  <span className="font-sans text-[7px] font-extrabold tracking-wider text-ink-500">MÙA</span>
                  <span className="font-num text-[22px] font-black italic leading-none text-ink-900">{s.number}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-sans text-[13px] font-extrabold text-ink-900">{s.started_at} → {s.ended_at ?? '?'}</div>
                  <div className="mt-0.5 font-sans text-[11px] font-semibold text-ink-500">{s.total_rounds} vòng</div>
                </div>
              </div>
            ))}
          </>
        )}

        {archived.length === 0 && (
          <div className="rounded-xl border border-dashed border-ink-300 bg-white px-4 py-5 text-center">
            <div className="font-sans text-[13px] font-bold text-ink-700">Chưa có mùa nào kết thúc.</div>
            <div className="mt-1 font-sans text-xs font-medium text-ink-500">Mùa đầu tiên của bạn sẽ xuất hiện ở đây.</div>
          </div>
        )}
      </div>
    </AdminShell>
  );
}
