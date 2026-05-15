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
      <div style={{ padding: '20px 18px 0' }}>
        <SectionHead eyebrow="QUẢN LÝ MÙA" title="Mùa giải" />

        {!active ? (
          // Season zero state
          <div>
            <div style={{ position: 'relative', overflow: 'hidden', background: 'var(--paper)', border: '2px dashed var(--ink-900)', borderRadius: 14, padding: '24px 20px 22px', marginBottom: 18 }}>
              <div aria-hidden style={{ position: 'absolute', top: 14, right: -14, transform: 'rotate(90deg)', transformOrigin: 'top right', fontFamily: 'var(--font-num)', fontWeight: 900, fontStyle: 'italic', fontSize: 13, letterSpacing: '0.3em', color: 'var(--ink-200)', whiteSpace: 'nowrap', userSelect: 'none' }}>1 · 2 · 3 · 4 · 5 · 6 · …</div>
              <div style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 10, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--ink-500)' }}>SẴN SÀNG</div>
              <h2 style={{ margin: '4px 0 0 0', fontFamily: 'var(--font-display)', fontWeight: 900, fontStyle: 'italic', fontSize: 64, lineHeight: 0.9, letterSpacing: '-0.035em', color: 'var(--ink-300)' }}>Mùa <span style={{ color: 'var(--ink-900)' }}>0</span></h2>
              <div style={{ marginTop: 6, fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: 12, color: 'var(--ink-500)' }}>Chưa khởi động · sẽ thành <strong style={{ color: 'var(--green-700)' }}>Mùa 1</strong> khi bạn bắt đầu.</div>
              <div style={{ marginTop: 16, height: 14, background: '#fff', border: '2px dashed var(--ink-300)', borderRadius: 999 }} />
            </div>
            <div style={{ background: 'var(--green-500)', border: '2px solid var(--ink-900)', borderRadius: 14, boxShadow: '0 4px 0 var(--ink-900)', padding: '16px 18px', marginBottom: 18, color: '#fff' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                <div style={{ width: 38, height: 38, borderRadius: 8, background: 'var(--ink-900)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--green-500)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8" fill="currentColor" stroke="none"/></svg>
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontFamily: 'var(--font-display)', fontWeight: 900, fontStyle: 'italic', fontSize: 20, lineHeight: 1, letterSpacing: '-0.025em' }}>Khởi động Mùa 1.</div>
                  <div style={{ marginTop: 4, fontFamily: 'var(--font-sans)', fontWeight: 600, fontSize: 12, lineHeight: 1.4, color: 'rgba(255,255,255,0.92)' }}>Đặt tên, số vòng, ngày bắt đầu.</div>
                  <div style={{ marginTop: 12 }}>
                    <SeasonActions nextNumber={1} />
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          // Active season
          <div style={{ background: '#fff', border: '2px solid var(--ink-900)', borderRadius: 14, boxShadow: '0 4px 0 var(--ink-900)', padding: '18px 18px 16px', marginBottom: 18, position: 'relative', overflow: 'hidden' }}>
            <div style={{ position: 'absolute', top: 14, right: 14 }}><AdminChip variant="green">ĐANG DIỄN RA</AdminChip></div>
            <div style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 10, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--green-700)' }}>HIỆN TẠI</div>
            <h2 style={{ margin: '4px 0 0 0', fontFamily: 'var(--font-display)', fontWeight: 900, fontStyle: 'italic', fontSize: 56, lineHeight: 0.9, letterSpacing: '-0.035em', color: 'var(--ink-900)' }}>Mùa <span style={{ color: 'var(--green-500)' }}>{active.number}</span></h2>
            <div style={{ marginTop: 16, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
              <div>
                <div style={{ fontFamily: 'var(--font-num)', fontWeight: 900, fontStyle: 'italic', fontSize: 24, lineHeight: 1, color: 'var(--ink-900)' }}>{completed}<span style={{ color: 'var(--ink-300)', fontWeight: 700 }}>/{active.total_rounds}</span></div>
                <div style={{ marginTop: 4, fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 9, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--ink-500)' }}>VÒNG</div>
              </div>
              <div>
                <div style={{ fontFamily: 'var(--font-num)', fontWeight: 900, fontStyle: 'italic', fontSize: 24, lineHeight: 1, color: 'var(--ink-900)' }}>{active.started_at}</div>
                <div style={{ marginTop: 4, fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 9, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--ink-500)' }}>BẮT ĐẦU</div>
              </div>
            </div>
            <div style={{ marginTop: 16 }}>
              <div style={{ height: 14, background: 'var(--green-050)', border: '2px solid var(--ink-900)', borderRadius: 999, overflow: 'hidden', position: 'relative' }}>
                <div style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: `${Math.min(100, (completed / active.total_rounds) * 100)}%`, background: 'var(--green-500)', borderRight: completed < active.total_rounds ? '2px solid var(--ink-900)' : 'none' }} />
              </div>
              <div style={{ marginTop: 6, display: 'flex', justifyContent: 'space-between', fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: 11, color: 'var(--ink-500)' }}>
                <span>Còn {active.total_rounds - completed} vòng nữa</span>
              </div>
            </div>
            <div style={{ marginTop: 16 }}>
              <SeasonActions nextNumber={active.number + 1} />
            </div>
          </div>
        )}

        {/* Archive */}
        {archived.length > 0 && (
          <>
            <div style={{ marginBottom: 10, fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 10, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--ink-500)' }}>ĐÃ LƯU TRỮ · {archived.length} MÙA</div>
            {archived.map(s => (
              <div key={s.id} style={{ background: '#fff', border: '1px solid var(--ink-200)', borderRadius: 12, boxShadow: '0 2px 0 var(--ink-900)', padding: '12px 14px', display: 'flex', alignItems: 'center', gap: 12, marginBottom: 10 }}>
                <div style={{ width: 48, height: 48, borderRadius: 8, background: 'var(--ink-100)', border: '1.5px solid var(--ink-300)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 7, letterSpacing: '0.12em', color: 'var(--ink-500)' }}>MÙA</span>
                  <span style={{ fontFamily: 'var(--font-num)', fontWeight: 900, fontStyle: 'italic', fontSize: 22, lineHeight: 1, color: 'var(--ink-900)' }}>{s.number}</span>
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 13, color: 'var(--ink-900)' }}>{s.started_at} → {s.ended_at ?? '?'}</div>
                  <div style={{ marginTop: 3, fontFamily: 'var(--font-sans)', fontWeight: 600, fontSize: 11, color: 'var(--ink-500)' }}>{s.total_rounds} vòng</div>
                </div>
              </div>
            ))}
          </>
        )}

        {archived.length === 0 && (
          <div style={{ padding: '20px 16px', background: '#fff', border: '1px dashed var(--ink-300)', borderRadius: 12, textAlign: 'center' }}>
            <div style={{ fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: 13, color: 'var(--ink-700)' }}>Chưa có mùa nào kết thúc.</div>
            <div style={{ marginTop: 4, fontFamily: 'var(--font-sans)', fontWeight: 500, fontSize: 12, color: 'var(--ink-500)' }}>Mùa đầu tiên của bạn sẽ xuất hiện ở đây.</div>
          </div>
        )}
      </div>
    </AdminShell>
  );
}
