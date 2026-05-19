'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AdminButton } from '@/components/admin/AdminShell';

export default function SeasonActions({ nextNumber }: { nextNumber: number }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function startDraft() {
    setLoading(true);
    setError(null);
    const res = await fetch('/api/seasons', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ total_weeks: 5, games_per_week: 2 }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({ error: 'Request failed' }));
      setError(data.error ?? 'Request failed');
      setLoading(false);
      return;
    }
    const season = await res.json();
    router.push(`/admin/mua-giai/${season.id}`);
    router.refresh();
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <AdminButton variant="ink" size="sm" onClick={startDraft}
        icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14"/><path d="M12 5l7 7-7 7"/></svg>}>
        {loading ? 'Đang tạo…' : `Chuẩn bị Mùa ${nextNumber}`}
      </AdminButton>
      {error && <div className="font-sans text-xs font-bold text-red-600">{error}</div>}
    </div>
  );
}
