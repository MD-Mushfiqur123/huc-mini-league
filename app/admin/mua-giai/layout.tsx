import { requireAdmin } from '@/lib/auth';
import { getAllSeasons } from '@/lib/db';
import { AdminShell, AdminChip } from '@/components/admin/AdminShell';
import { ListRail, ListRailItem } from '@/components/admin/ListRail';

export const dynamic = 'force-dynamic';

export default async function MuaGiaiLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  const seasons = getAllSeasons();

  return (
    <AdminShell>
      <div className="flex">
        <ListRail>
          {seasons.map(s => (
            <ListRailItem key={s.id} href={`/admin/mua-giai/${s.id}`}>
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-md border-2 border-current bg-white/10 font-num text-[15px] font-black italic leading-none">
                  {s.number}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-sans text-[12px] font-extrabold tracking-tight">Mùa {s.number}</div>
                  <div className="mt-0.5 font-sans text-[10px] font-bold opacity-80">{s.total_weeks} vòng</div>
                </div>
                <AdminChip variant={s.status === 'active' ? 'green' : 'paper'}>
                  {s.status === 'active' ? 'ĐANG' : 'LƯU TRỮ'}
                </AdminChip>
              </div>
            </ListRailItem>
          ))}
          {seasons.length === 0 && (
            <div className="px-3 py-6 text-center font-sans text-[12px] font-medium text-ink-500">
              Chưa có mùa nào.
            </div>
          )}
        </ListRail>
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </AdminShell>
  );
}
