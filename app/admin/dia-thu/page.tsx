import { requireAdmin } from '@/lib/auth';
import { getAllPlayers } from '@/lib/db';
import { AdminShell, AdminChip, SectionHead } from '@/components/admin/AdminShell';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

export default async function PlayersPage() {
  await requireAdmin();
  const players = getAllPlayers();
  const males   = players.filter(p => p.gender === 'male');
  const females = players.filter(p => p.gender === 'female');

  const initials = (n: string) => n.split(' ').map(w => w[0]).filter(Boolean).slice(0, 2).join('').toUpperCase();

  return (
    <AdminShell>
      <div className="px-4 pt-5 md:px-6">
        <div className="mb-4 flex items-end justify-between">
          <SectionHead eyebrow="ROSTER" title="Đĩa thủ" />
          <Link href="/admin/dia-thu/them" className="flex h-[38px] w-[38px] cursor-pointer items-center justify-center rounded-full border-2 border-ink-900 bg-ink-900 text-yellow-500 shadow-[0_2px_0_var(--color-ink-900)]" style={{ all: 'unset' }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="M12 5v14M5 12h14"/></svg>
          </Link>
        </div>

        <div className="mb-3.5 flex flex-wrap gap-2">
          <AdminChip variant="ink">TẤT CẢ · {players.length}</AdminChip>
          <AdminChip variant="soft">NAM · {males.length}</AdminChip>
          <AdminChip variant="paper">NỮ · {females.length}</AdminChip>
        </div>

        <div className="overflow-hidden rounded-xl border border-ink-200 bg-white shadow-[0_4px_0_var(--color-ink-900)]">
          {players.map((p, i) => (
            <Link key={p.id} href={`/admin/dia-thu/${p.id}/sua`} className="block no-underline">
              <div className={`flex cursor-pointer items-center gap-3 bg-white px-3.5 py-3 ${i < players.length - 1 ? 'border-b border-ink-100' : ''}`}>
                <span className="inline-flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full border-2 border-ink-900 bg-yellow-500 font-display text-sm font-black italic text-ink-900">{initials(p.name)}</span>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-sans text-sm font-extrabold text-ink-900">{p.name}</div>
                  <div className="mt-0.5 flex items-center gap-1.5 font-sans text-[11px] text-ink-500">
                    {p.number && <span className="font-extrabold tracking-tight">#{p.number}</span>}
                    {p.number && <span>·</span>}
                    <span className="font-bold tracking-wider">{p.role}</span>
                  </div>
                </div>
                <AdminChip variant={p.gender === 'female' ? 'paper' : 'soft'}>
                  {p.gender === 'female' ? 'NỮ' : 'NAM'}
                </AdminChip>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--color-ink-300)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
              </div>
            </Link>
          ))}
          {players.length === 0 && (
            <div className="px-5 py-10 text-center font-sans text-sm font-bold text-ink-500">Chưa có đĩa thủ nào.</div>
          )}
        </div>
      </div>
    </AdminShell>
  );
}
