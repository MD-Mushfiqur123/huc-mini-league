import { requireAdmin } from '@/lib/auth';
import { getActiveSeason, getMatchdays } from '@/lib/db';
import { AdminShell, SectionHead } from '@/components/admin/AdminShell';
import UploadForm from './UploadForm';

export const dynamic = 'force-dynamic';

export default async function ResultsPage() {
  await requireAdmin();
  const season = getActiveSeason();
  const matchdays = season ? getMatchdays(season.id) : [];
  const upcoming = matchdays.filter(m => m.status === 'upcoming').sort((a, b) => a.round_number - b.round_number);

  return (
    <AdminShell>
      <div style={{ padding: '20px 18px 0' }}>
        <SectionHead eyebrow="CSV · BẢNG ĐIỂM TRẬN" title="Ghi kết quả" />
        <p style={{ margin: '0 0 18px 0', fontFamily: 'var(--font-sans)', fontWeight: 500, fontSize: 13, color: 'var(--ink-500)', lineHeight: 1.45 }}>
          Chuẩn bị CSV → chọn vòng đấu → dán hoặc tải file.
        </p>
        <UploadForm upcomingMatchdays={upcoming} />
      </div>
    </AdminShell>
  );
}
