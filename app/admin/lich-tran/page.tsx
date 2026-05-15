import { requireAdmin } from '@/lib/auth';
import { getActiveSeason, getMatchdays, getMatchesForMatchday } from '@/lib/db';
import { AdminShell, AdminChip, SectionHead } from '@/components/admin/AdminShell';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

export default async function SchedulePage() {
  await requireAdmin();
  const season = getActiveSeason();
  const matchdays = season ? getMatchdays(season.id) : [];
  const upcoming  = matchdays.filter(m => m.status === 'upcoming').sort((a, b) => a.round_number - b.round_number);
  const past      = matchdays.filter(m => m.status === 'completed').sort((a, b) => b.round_number - a.round_number);

  return (
    <AdminShell>
      <div style={{ padding: '20px 18px 0' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 16 }}>
          <SectionHead eyebrow={season ? `MÙA ${season.number} · ${past.length}/${season.total_rounds} VÒNG` : 'CHƯA CÓ MÙA'} title="Lịch trận" />
          <Link href="/admin/lich-tran/them" style={{ all: 'unset', cursor: 'pointer', width: 38, height: 38, borderRadius: 999, background: 'var(--ink-900)', color: 'var(--yellow-500)', border: '2px solid var(--ink-900)', boxShadow: '0 2px 0 var(--ink-900)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="M12 5v14M5 12h14"/></svg>
          </Link>
        </div>

        {/* Upcoming */}
        {upcoming.length > 0 && (
          <>
            <div style={{ marginBottom: 10, fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 10, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--ink-500)' }}>SẮP TỚI</div>
            {upcoming.slice(0, 1).map(m => (
              <div key={m.id} style={{ background: 'var(--green-500)', border: '2px solid var(--ink-900)', borderRadius: 14, boxShadow: '0 4px 0 var(--ink-900)', padding: '16px 18px', color: '#fff', marginBottom: 20 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                  <div>
                    <div style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 9, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--ink-900)' }}>SẮP TỚI</div>
                    <div style={{ marginTop: 6, fontFamily: 'var(--font-display)', fontWeight: 900, fontStyle: 'italic', fontSize: 30, lineHeight: 1, letterSpacing: '-0.03em' }}>Vòng {m.round_number}</div>
                  </div>
                  <Link href={`/admin/lich-tran/${m.id}/sua`} style={{ all: 'unset', cursor: 'pointer' }}>
                    <AdminChip variant="paper">CHỈNH SỬA</AdminChip>
                  </Link>
                </div>
                <div style={{ marginTop: 12, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div>
                    <div style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 9, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.7)' }}>NGÀY</div>
                    <div style={{ marginTop: 4, fontFamily: 'var(--font-num)', fontWeight: 800, fontStyle: 'italic', fontSize: 20, lineHeight: 1, color: '#fff' }}>{m.date}</div>
                  </div>
                  <div>
                    <div style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 9, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.7)' }}>GIỜ</div>
                    <div style={{ marginTop: 4, fontFamily: 'var(--font-num)', fontWeight: 800, fontStyle: 'italic', fontSize: 20, lineHeight: 1, color: '#fff' }}>{m.time}</div>
                  </div>
                  <div style={{ gridColumn: '1 / -1' }}>
                    <div style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 9, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.7)' }}>SÂN</div>
                    <div style={{ marginTop: 4, fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 15 }}>{m.venue}</div>
                  </div>
                </div>
              </div>
            ))}
          </>
        )}

        {/* Past */}
        {past.length > 0 && (
          <>
            <div style={{ marginTop: 4, marginBottom: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 10, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--ink-500)' }}>ĐÃ DIỄN RA</span>
              <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: 11, color: 'var(--ink-500)' }}>{past.length} vòng</span>
            </div>
            {past.map(m => {
              const matches = getMatchesForMatchday(m.id);
              return (
                <div key={m.id} style={{ background: '#fff', border: '1px solid var(--ink-200)', borderRadius: 12, boxShadow: '0 2px 0 var(--ink-900)', padding: '12px 14px', display: 'flex', alignItems: 'center', gap: 12, marginBottom: 10 }}>
                  <div style={{ width: 40, height: 40, borderRadius: 8, background: 'var(--green-050)', border: '1.5px solid var(--ink-200)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 7, letterSpacing: '0.12em', color: 'var(--ink-500)' }}>VÒNG</span>
                    <span style={{ fontFamily: 'var(--font-num)', fontWeight: 900, fontStyle: 'italic', fontSize: 18, lineHeight: 1, color: 'var(--ink-900)' }}>{m.round_number}</span>
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 14, color: 'var(--ink-900)' }}>{m.date}</div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 2, marginTop: 2 }}>
                      {matches.map(mt => (
                        <div key={mt.id} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 9, color: 'var(--ink-500)' }}>T{mt.match_number}</span>
                          <span style={{ width: 8, height: 8, borderRadius: 999, background: 'var(--green-500)', border: '1.5px solid var(--ink-900)' }} />
                          <span style={{ fontFamily: 'var(--font-num)', fontWeight: 800, fontStyle: 'italic', fontSize: 13, color: 'var(--ink-700)' }}>
                            {mt.green_score ?? '—'}–{mt.red_score ?? '—'}
                          </span>
                          <span style={{ width: 8, height: 8, borderRadius: 999, background: 'var(--red-500)', border: '1.5px solid var(--ink-900)' }} />
                        </div>
                      ))}
                    </div>
                  </div>
                  <AdminChip variant="soft">{matches.filter(mt => mt.status === 'completed').length}/{matches.length}</AdminChip>
                </div>
              );
            })}
          </>
        )}

        {matchdays.length === 0 && (
          <div style={{ padding: '40px 20px', textAlign: 'center', fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: 14, color: 'var(--ink-500)' }}>
            Chưa có vòng đấu nào. Nhấn + để tạo mới.
          </div>
        )}
      </div>
    </AdminShell>
  );
}
