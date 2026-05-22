'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AdminButton } from '@/components/admin/AdminShell';
import type { Matchday } from '@/lib/db';

type Pending = Matchday['status'] | 'delete' | null;

export default function WeekStatusActions({ matchday }: { matchday: Matchday }) {
  const router = useRouter();
  const [pending, setPending] = useState<Pending>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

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

  async function performDelete() {
    setPending('delete');
    setError(null);
    const res = await fetch(`/api/matchdays/${matchday.id}`, { method: 'DELETE' });
    if (!res.ok) {
      const data = await res.json().catch(() => ({ error: 'Lỗi' }));
      setError(data.error ?? 'Lỗi');
      setPending(null);
      return;
    }
    setConfirmOpen(false);
    router.push('/admin/lich-tran');
    router.refresh();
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
    <>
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
            variant="danger"
            size="sm"
            disabled={pending !== null}
            onClick={() => {
              setError(null);
              setConfirmOpen(true);
            }}
          >
            Huỷ
          </AdminButton>
        </div>
        {error && !confirmOpen && <div className="font-sans text-xs font-bold text-red-600">{error}</div>}
      </div>
      {confirmOpen && (
        <WeekDeleteModal
          weekNumber={matchday.week_number}
          isPending={pending === 'delete'}
          error={error}
          onConfirm={performDelete}
          onClose={() => {
            if (pending === 'delete') return;
            setConfirmOpen(false);
            setError(null);
          }}
        />
      )}
    </>
  );
}

function WeekDeleteModal({
  weekNumber,
  isPending,
  error,
  onConfirm,
  onClose,
}: {
  weekNumber: number;
  isPending: boolean;
  error: string | null;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const [secondsRemaining, setSecondsRemaining] = useState(5);

  useEffect(() => {
    const id = setInterval(() => {
      setSecondsRemaining(s => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const ready = secondsRemaining === 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="week-delete-heading"
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink-900/60 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-2xl border-2 border-ink-900 bg-white p-5 shadow-[0_4px_0_var(--color-ink-900)]"
        onClick={e => e.stopPropagation()}
      >
        <h2
          id="week-delete-heading"
          className="m-0 font-display text-2xl font-black italic leading-none tracking-tight text-red-700"
        >
          XOÁ TUẦN {weekNumber}?
        </h2>
        <ul className="mt-4 flex flex-col gap-2 font-sans text-[13px] font-medium text-ink-900">
          <li>• Toàn bộ trận trong tuần này sẽ bị xoá vĩnh viễn.</li>
          <li>• Mọi thống kê và lịch sử điểm của các trận đó sẽ mất.</li>
          <li>• Slot tuần {weekNumber} sẽ trống và có thể được tạo lại sau.</li>
        </ul>
        {error && (
          <div className="mt-3 rounded-lg border border-red-700 bg-red-100 px-3 py-2 font-sans text-xs font-bold text-red-700">
            {error}
          </div>
        )}
        <div className="mt-5 flex flex-col gap-2">
          <button
            type="button"
            disabled={!ready || isPending}
            onClick={onConfirm}
            className="h-11 rounded-lg border-2 border-ink-900 bg-red-600 px-4 font-sans text-sm font-extrabold uppercase tracking-wider text-white shadow-[0_2px_0_var(--color-ink-900)] disabled:opacity-50"
          >
            {isPending
              ? 'Đang xoá…'
              : ready
              ? 'XOÁ VĨNH VIỄN'
              : `Xác nhận sau ${secondsRemaining}s`}
          </button>
          <button
            type="button"
            disabled={isPending}
            onClick={onClose}
            className="h-11 rounded-lg border-2 border-ink-900 bg-white px-4 font-sans text-sm font-extrabold uppercase tracking-wider text-ink-900 disabled:opacity-50"
          >
            Quay lại
          </button>
        </div>
      </div>
    </div>
  );
}
