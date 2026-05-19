import { requireAdmin } from '@/lib/auth';
import { getAllPlayers } from '@/lib/db';
import { AdminShell } from '@/components/admin/AdminShell';
import DiaThuProvider from './DiaThuRail';

export const dynamic = 'force-dynamic';

export default async function DiaThuLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  const players = getAllPlayers();

  return (
    <AdminShell>
      <DiaThuProvider initial={players}>{children}</DiaThuProvider>
    </AdminShell>
  );
}
