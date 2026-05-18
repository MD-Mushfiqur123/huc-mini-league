import { requireAdmin } from '@/lib/auth';
import { getAllPlayers } from '@/lib/db';
import { AdminShell, AdminChip } from '@/components/admin/AdminShell';
import { ListRail, ListRailItem } from '@/components/admin/ListRail';

export const dynamic = 'force-dynamic';

const initials = (n: string) => n.split(' ').map(w => w[0]).filter(Boolean).slice(0, 2).join('').toUpperCase();

export default async function DiaThuLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  const players = getAllPlayers();

  return (
    <AdminShell>
      <div className="flex">
        <ListRail add={{ href: '/admin/dia-thu/them', label: 'Đĩa thủ mới' }}>
          {players.map(p => (
            <ListRailItem key={p.id} href={`/admin/dia-thu/${p.id}/sua`}>
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-current bg-yellow-500 font-display text-[11px] font-black italic text-ink-900">
                  {initials(p.name)}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-sans text-[12px] font-extrabold tracking-tight">{p.name}</div>
                  <div className="mt-0.5 font-sans text-[10px] font-bold opacity-80">
                    {p.role}{p.number ? ` · #${p.number}` : ''}
                  </div>
                </div>
                <AdminChip variant={p.gender === 'female' ? 'paper' : 'soft'}>
                  {p.gender === 'female' ? 'NỮ' : 'NAM'}
                </AdminChip>
              </div>
            </ListRailItem>
          ))}
          {players.length === 0 && (
            <div className="px-3 py-6 text-center font-sans text-[12px] font-medium text-ink-500">
              Chưa có đĩa thủ nào.
            </div>
          )}
        </ListRail>
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </AdminShell>
  );
}
