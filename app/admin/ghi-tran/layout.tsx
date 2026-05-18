import { requireAdmin } from '@/lib/auth';
import { getActiveSeason, getMatchesForSeason } from '@/lib/db';
import { AdminShell } from '@/components/admin/AdminShell';
import { ListRail, ListRailItem } from '@/components/admin/ListRail';
import { formatMatchdayDateShort } from '@/lib/date';

export const dynamic = 'force-dynamic';

export default async function GhiTranLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  const season = getActiveSeason();
  const matches = season ? getMatchesForSeason(season.id) : [];
  const open = matches.filter(m => m.status === 'upcoming');

  return (
    <AdminShell>
      <div className="flex">
        <ListRail>
          {open.map(m => (
            <ListRailItem key={m.id} href={`/admin/ghi-tran/${m.id}`}>
              <div className="font-sans text-[12px] font-extrabold tracking-tight">
                Vòng {m.round_number} · Trận {m.match_number}
              </div>
              <div className="mt-0.5 font-sans text-[11px] font-bold opacity-80">
                {formatMatchdayDateShort(m.date)}
              </div>
            </ListRailItem>
          ))}
          {open.length === 0 && (
            <div className="px-3 py-6 text-center font-sans text-[12px] font-medium text-ink-500">
              Không có trận nào đang chờ ghi.
            </div>
          )}
        </ListRail>
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </AdminShell>
  );
}
