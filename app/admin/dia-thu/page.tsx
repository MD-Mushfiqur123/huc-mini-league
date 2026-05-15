import { requireAdmin } from '@/lib/auth';
import { getAllPlayers } from '@/lib/db';
import { AdminShell, AdminChip, SectionHead } from '@/components/admin/AdminShell';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

export default async function PlayersPage() {
  await requireAdmin();
  const players = getAllPlayers();
  const active   = players.filter(p => p.status === 'active');
  const injured  = players.filter(p => p.status === 'injured');
  const archived = players.filter(p => p.status === 'archived');

  const initials = (n: string) => n.split(' ').map(w => w[0]).filter(Boolean).slice(0, 2).join('').toUpperCase();

  return (
    <AdminShell>
      <div style={{ padding: '20px 18px 0' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 16 }}>
          <SectionHead eyebrow="ROSTER" title="Đĩa thủ" />
          <Link href="/admin/dia-thu/them" style={{ all: 'unset', cursor: 'pointer', width: 38, height: 38, borderRadius: 999, background: 'var(--ink-900)', color: 'var(--yellow-500)', border: '2px solid var(--ink-900)', boxShadow: '0 2px 0 var(--ink-900)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="M12 5v14M5 12h14"/></svg>
          </Link>
        </div>

        {/* Count chips */}
        <div style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
          <AdminChip variant="ink">TẤT CẢ · {players.length}</AdminChip>
          <AdminChip variant="soft">ĐANG ĐẤU · {active.length}</AdminChip>
          {injured.length > 0 && <AdminChip variant="red">CHẤN THƯƠNG · {injured.length}</AdminChip>}
          {archived.length > 0 && <AdminChip variant="paper">LƯU TRỮ · {archived.length}</AdminChip>}
        </div>

        {/* Player list */}
        <div style={{ background: '#fff', border: '1px solid var(--ink-200)', borderRadius: 12, boxShadow: '0 4px 0 var(--ink-900)', overflow: 'hidden' }}>
          {players.map((p, i) => {
            const isArchived = p.status === 'archived';
            const isInjured  = p.status === 'injured';
            return (
              <Link key={p.id} href={`/admin/dia-thu/${p.id}/sua`} style={{ textDecoration: 'none' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', borderBottom: i < players.length - 1 ? '1px solid var(--ink-100)' : 'none', background: isArchived ? 'var(--ink-100)' : '#fff', opacity: isArchived ? 0.7 : 1, cursor: 'pointer' }}>
                  <span style={{ width: 38, height: 38, borderRadius: 999, background: isArchived ? 'var(--ink-300)' : 'var(--yellow-500)', border: '2px solid var(--ink-900)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--font-display)', fontWeight: 900, fontStyle: 'italic', fontSize: 14, color: 'var(--ink-900)', flexShrink: 0 }}>{initials(p.name)}</span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 14, color: 'var(--ink-900)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</div>
                    <div style={{ marginTop: 2, display: 'flex', alignItems: 'center', gap: 6, fontFamily: 'var(--font-sans)', fontSize: 11, color: 'var(--ink-500)' }}>
                      {p.number && <span style={{ fontWeight: 800, letterSpacing: '0.06em' }}>#{p.number}</span>}
                      {p.number && <span>·</span>}
                      <span style={{ fontWeight: 700, letterSpacing: '0.08em' }}>{p.role}</span>
                    </div>
                  </div>
                  {isInjured  && <AdminChip variant="red">CHẤN THƯƠNG</AdminChip>}
                  {isArchived && <AdminChip variant="paper">LƯU TRỮ</AdminChip>}
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--ink-300)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
                </div>
              </Link>
            );
          })}
          {players.length === 0 && (
            <div style={{ padding: '40px 20px', textAlign: 'center', fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: 14, color: 'var(--ink-500)' }}>Chưa có đĩa thủ nào.</div>
          )}
        </div>
      </div>
    </AdminShell>
  );
}
