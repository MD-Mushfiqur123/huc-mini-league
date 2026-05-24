'use client';

import { useEffect, useState } from 'react';
import { AdminButton } from '@/components/admin/AdminShell';
import { trackerDb } from '@/lib/idb/db';

type Props = {
  matchId: number;
  weekNumber: number;
  matchNumber: number;
};

export default function ResetMatchButton({ matchId, weekNumber, matchNumber }: Props) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function performReset() {
    setPending(true);
    setError(null);
    const res = await fetch(`/api/matches/${matchId}/reset`, { method: 'POST' });
    if (!res.ok) {
      const data = await res.json().catch(() => ({ error: 'Lỗi' }));
      setError(data.error ?? 'Lỗi');
      setPending(false);
      return;
    }
    try {
      await trackerDb().outbox.where({ matchId }).delete();
      await trackerDb().matchCache.update(matchId, {
        points: [],
        greenScore: 0,
        redScore: 0,
        lastSyncedAt: Date.now(),
      });
    } catch {}
    window.location.reload();
  }

  return (
    <>
      <AdminButton
        fullWidth
        variant="danger"
        disabled={pending}
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
      >
        Reset trận
      </AdminButton>
      {open && (
        <ResetMatchModal
          weekNumber={weekNumber}
          matchNumber={matchNumber}
          isPending={pending}
          error={error}
          onConfirm={performReset}
          onClose={() => {
            if (pending) return;
            setOpen(false);
            setError(null);
          }}
        />
      )}
    </>
  );
}

function ResetMatchModal({
  weekNumber,
  matchNumber,
  isPending,
  error,
  onConfirm,
  onClose,
}: {
  weekNumber: number;
  matchNumber: number;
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
      aria-labelledby="match-reset-heading"
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink-900/60 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-2xl border-2 border-ink-900 bg-white p-5 shadow-[0_4px_0_var(--color-ink-900)]"
        onClick={e => e.stopPropagation()}
      >
        <h2
          id="match-reset-heading"
          className="m-0 font-display text-2xl font-black italic leading-none tracking-tight text-red-700"
        >
          RESET TRẬN {matchNumber} · TUẦN {weekNumber}?
        </h2>
        <ul className="mt-4 flex flex-col gap-2 font-sans text-[13px] font-medium text-ink-900">
          <li>• Toàn bộ điểm và lịch sử ghi điểm sẽ bị xoá.</li>
          <li>• Tỷ số và thống kê cá nhân trong trận sẽ reset về 0.</li>
          <li>• Trận về trạng thái CHƯA ĐÁ. Roster được giữ nguyên.</li>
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
              ? 'Đang reset…'
              : ready
              ? 'RESET TRẬN'
              : `Xác nhận sau ${secondsRemaining}s`}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="h-11 rounded-lg border-2 border-ink-900 bg-white px-4 font-sans text-sm font-extrabold uppercase tracking-wider text-ink-900"
          >
            Quay lại
          </button>
        </div>
      </div>
    </div>
  );
}
