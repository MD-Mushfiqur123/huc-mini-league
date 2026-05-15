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
      <div className="px-4 pt-5 md:px-6">
        <SectionHead eyebrow="CSV · BẢNG ĐIỂM TRẬN" title="Ghi kết quả" />
        <p className="m-0 mb-4 font-sans text-[13px] font-medium leading-snug text-ink-500">
          Chọn trận đấu chưa ghi → dán hoặc tải CSV.
        </p>
        <UploadForm openMatches={open} />
      </div>
    </AdminShell>
  );
}
