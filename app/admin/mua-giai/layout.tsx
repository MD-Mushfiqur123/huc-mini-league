import { requireAdmin } from '@/lib/auth';
import { getAllSeasons, type Season } from '@/lib/db';
import { AdminShell, AdminChip } from '@/components/admin/AdminShell';
import { ListRail, ListRailItem } from '@/components/admin/ListRail';

export const dynamic = 'force-dynamic';

function statusRank(s: Season): number {
  if (s.status === 'draft') return 0;
  if (s.status === 'active') return 1;
  return 2;
}

export default async function MuaGiaiLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  const seasons = [...getAllSeasons()].sort((a, b) => statusRank(a) - statusRank(b) || b.number - a.number);

  return (
    <AdminShell>
      <div className="flex">
        <ListRail>
          {seasons.map(s => {
            const chipVariant = s.status === 'active' ? 'green' : s.status === 'draft' ? 'yellow' : 'paper';
            const chipLabel = s.status === 'active' ? 'ĐANG DIỄN RA' : s.status === 'draft' ? 'NHÁP' : 'LƯU TRỮ';
            return (
              <ListRailItem key={s.id} href={`/admin/mua-giai/${s.id}`}>
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-md border-2 border-current bg-white/10 font-num text-[15px] font-black italic leading-none">
                    {s.number}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-sans text-[12px] font-extrabold tracking-tight">Mùa {s.number}</div>
                    <div className="mt-0.5 font-sans text-[10px] font-bold opacity-80">{s.total_weeks} tuần · {s.games_per_week}/tuần</div>
                  </div>
                  <AdminChip variant={chipVariant}>{chipLabel}</AdminChip>
                </div>
              </ListRailItem>
            );
          })}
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
