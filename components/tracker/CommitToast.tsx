'use client';

import { useEffect } from 'react';

type Tone = 'ta' | 'dr' | 'st';

type Props = {
  tone: Tone;
  body: string;
  onUndo: () => void;
  onDismiss: () => void;
  durationMs?: number;
};

const TONE_BG: Record<Tone, string> = {
  ta: 'bg-red-500',
  dr: 'bg-ink-700',
  st: 'bg-ink-700',
};

export function CommitToast({ tone, body, onUndo, onDismiss, durationMs = 3000 }: Props) {
  useEffect(() => {
    const t = setTimeout(onDismiss, durationMs);
    return () => clearTimeout(t);
  }, [onDismiss, durationMs]);

  return (
    <div role="status" className={`relative overflow-hidden rounded-xl border-2 border-ink-900 text-white shadow-[0_2px_0_var(--color-ink-900)] ${TONE_BG[tone]}`}>
      <div className="flex items-center justify-between gap-3 px-3 py-2">
        <span className="font-sans text-[12px] font-extrabold">{body}</span>
        <button
          type="button"
          onClick={onUndo}
          className="rounded-lg border-2 border-white bg-white px-3 py-1 font-sans text-[11px] font-extrabold uppercase tracking-wider text-ink-900"
        >
          ↶ Undo
        </button>
      </div>
      <div
        aria-hidden
        className="absolute bottom-0 left-0 h-1 bg-white/60"
        style={{ animation: `huc-toast-countdown ${durationMs}ms linear forwards` }}
      />
    </div>
  );
}
