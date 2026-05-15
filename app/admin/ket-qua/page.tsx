import { requireAdmin } from '@/lib/auth';
import { getActiveSeason, getMatchesForSeason } from '@/lib/db';
import { AdminShell, SectionHead } from '@/components/admin/AdminShell';
import UploadForm from './UploadForm';

export const dynamic = 'force-dynamic';

export default async function ResultsPage() {
  await requireAdmin();
  const season = getActiveSeason();
  const matches = season ? getMatchesForSeason(season.id) : [];
  const open = matches.filter(m => m.status === 'upcoming');

  return (
    <AdminShell>
      <div style={{ padding: '20px 18px 0' }}>
        <SectionHead eyebrow="CSV · BẢNG ĐIỂM TRẬN" title="Ghi kết quả" />
        <p style={{ margin: '0 0 18px 0', fontFamily: 'var(--font-sans)', fontWeight: 500, fontSize: 13, color: 'var(--ink-500)', lineHeight: 1.45 }}>
          Chọn trận đấu chưa ghi → dán hoặc tải CSV.
        </p>
        <UploadForm openMatches={open} />
      </div>
    </AdminShell>
  );
}
