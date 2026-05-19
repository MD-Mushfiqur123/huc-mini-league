'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function DeleteDraftButton({ seasonId, seasonNumber }: { seasonId: number; seasonNumber: number }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function remove() {
    if (!confirm(`Xoá bản nháp Mùa ${seasonNumber}?`)) return;
    setLoading(true);
    const res = await fetch(`/api/seasons/${seasonId}`, { method: 'DELETE' });
    if (!res.ok) {
      const data = await res.json().catch(() => ({ error: 'Delete failed' }));
      alert(data.error ?? 'Delete failed');
      setLoading(false);
      return;
    }
    router.push('/admin/mua-giai');
    router.refresh();
  }

  return (
    <button onClick={remove} disabled={loading}
      className="font-sans text-xs font-extrabold uppercase tracking-wider text-red-600 underline disabled:opacity-50">
      {loading ? 'Đang xoá…' : 'Xoá bản nháp'}
    </button>
  );
}
