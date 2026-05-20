import { requireAdmin } from '@/lib/auth';
import { getActiveSeason, getMatchdays, getMatchesForMatchday } from '@/lib/db';
import { AdminShell } from '@/components/admin/AdminShell';
import { ListRail, ListRailItem } from '@/components/admin/ListRail';
import { formatMatchdayDateShort } from '@/lib/date';

export const dynamic = 'force-dynamic';

export default async function LichTranLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  const season = getActiveSeason();
  const matchdays = season
    ? getMatchdays(season.id).sort((a, b) => a.week_number - b.week_number)
    : [];

  return (
    <AdminShell>
      <div className="flex">
        <ListRail add={{ href: '/admin/lich-tran/them', label: 'Tuần mới' }}>
          {matchdays.map(m => {
            const matches = getMatchesForMatchday(m.id);
            const done = matches.filter(x => x.status === 'completed').length;
            return (
              <ListRailItem key={m.id} href={`/admin/lich-tran/${m.id}/sua`}>
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 flex-col items-center justify-center rounded-md border-2 border-current bg-white/10 font-num text-[13px] font-black italic leading-none">
                    {m.week_number}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-sans text-[12px] font-extrabold tracking-tight">
                      {formatMatchdayDateShort(m.date)}
                    </div>
                    <div className="mt-0.5 font-sans text-[10px] font-bold opacity-80">
                      {done}/{matches.length} trận
                    </div>
                  </div>
                </div>
              </ListRailItem>
            );
          })}
          {matchdays.length === 0 && (
            <div className="px-3 py-6 text-center font-sans text-[12px] font-medium text-ink-500">
              Chưa có tuần nào.
            </div>
          )}
        </ListRail>
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </AdminShell>
  );
}
