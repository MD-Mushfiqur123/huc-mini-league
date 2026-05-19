'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AdminButton } from '@/components/admin/AdminShell';
import type { Matchday } from '@/lib/db';

export default function WeekStatusActions({ matchday }: { matchday: Matchday }) {
  const router = useRouter();
  const [pending, setPending] = useState<Matchday['status'] | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function setStatus(status: Matchday['status'], confirmText: string) {
    if (!confirm(confirmText)) return;
    setPending(status);
    setError(null);
    const res = await fetch(`/api/matchdays/${matchday.id}/status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({ error: 'Lỗi' }));
      setError(data.error ?? 'Lỗi');
      setPending(null);
      return;
    }
    setPending(null);
    router.refresh();
  }

  if (matchday.status === 'cancelled') {
    return <div className="font-sans text-[12px] font-extrabold uppercase tracking-wider text-red-500">ĐÃ HUỶ TUẦN</div>;
  }

  if (matchday.status === 'completed') {
    return (
      <div className="flex items-center gap-3">
        <span className="font-sans text-[12px] font-extrabold uppercase tracking-wider text-green-700">ĐÃ KẾT THÚC</span>
        <button
          type="button"
          onClick={() => setStatus('upcoming', `Mở lại Tuần ${matchday.week_number}?`)}
          disabled={pending !== null}
          className="font-sans text-[11px] font-extrabold uppercase tracking-wider text-ink-500 underline disabled:opacity-50"
        >
          {pending === 'upcoming' ? 'Đang mở…' : 'Mở lại'}
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <AdminButton
          variant="primary"
          size="sm"
          disabled={pending !== null}
          onClick={() => setStatus('completed', `Kết thúc Tuần ${matchday.week_number}?`)}
        >
          {pending === 'completed' ? 'Đang kết thúc…' : 'Kết thúc tuần'}
        </AdminButton>
        <AdminButton
          variant="ghost"
          size="sm"
          disabled={pending !== null}
          onClick={() => setStatus('postponed', `Hoãn Tuần ${matchday.week_number}?`)}
        >
          Hoãn
        </AdminButton>
        <AdminButton
          variant="danger"
          size="sm"
          disabled={pending !== null}
          onClick={() => setStatus('cancelled', `Huỷ Tuần ${matchday.week_number}? Tất cả trận sẽ huỷ theo.`)}
        >
          Huỷ
        </AdminButton>
      </div>
      {error && <div className="font-sans text-xs font-bold text-red-600">{error}</div>}
    </div>
  );
}
