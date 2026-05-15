'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AdminButton } from '@/components/admin/AdminShell';

export default function SeasonActions({ nextNumber }: { nextNumber: number }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function startNewSeason() {
    setLoading(true);
    await fetch('/api/seasons', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ number: nextNumber, total_rounds: 8 }) });
    router.refresh();
  }

  return (
    <AdminButton variant="ink" size="sm" onClick={startNewSeason}
      icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14"/><path d="M12 5l7 7-7 7"/></svg>}>
      {loading ? 'Đang tạo…' : `Bắt đầu mùa ${nextNumber}`}
    </AdminButton>
  );
}
