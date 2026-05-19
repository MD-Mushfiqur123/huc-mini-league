'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AdminButton } from '@/components/admin/AdminShell';

export default function ActivateSeasonButton({ seasonId, seasonNumber }: { seasonId: number; seasonNumber: number }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function activate() {
    if (!confirm(`Khoá cấu hình và bắt đầu Mùa ${seasonNumber}?`)) return;
    setLoading(true);
    setError(null);
    const res = await fetch(`/api/seasons/${seasonId}/activate`, { method: 'POST' });
    if (!res.ok) {
      const data = await res.json().catch(() => ({ error: 'Activation failed' }));
      setError(data.error ?? 'Activation failed');
      setLoading(false);
      return;
    }
    router.refresh();
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <AdminButton variant="primary" size="sm" onClick={activate} disabled={loading}>
        {loading ? 'Đang khoá…' : 'Bắt đầu mùa'}
      </AdminButton>
      {error && <div className="font-sans text-xs font-bold text-red-600">{error}</div>}
    </div>
  );
}
