'use client';

import type { ChainAction } from '@/lib/tracker-chain';

const ACTIONS: Array<{ key: ChainAction; label: string }> = [
  { key: 'score', label: 'SCORE' },
  { key: 'ta',    label: 'TA' },
  { key: 'dr',    label: 'DR' },
  { key: 'st',    label: 'ST' },
  { key: 'cal',   label: 'Cal' },
];

type Props = {
  armed: ChainAction | null;
  onAction: (action: ChainAction) => void;
};

export function ActionBar({ armed, onAction }: Props) {
  return (
    <div className="flex gap-1.5 rounded-xl border-2 border-ink-900 bg-ink-900 p-1.5 shadow-[0_2px_0_var(--color-ink-900)]">
      {ACTIONS.map(({ key, label }) => {
        const isArmed = armed === key;
        const isDimmed = armed !== null && !isArmed;
        return (
          <button
            key={key}
            type="button"
            data-armed={isArmed}
            onClick={() => onAction(key)}
            className={`flex-1 rounded-lg border-2 border-white px-2 py-3 font-sans text-[12px] font-black uppercase transition-opacity ${
              isArmed ? 'bg-yellow-500 text-ink-900' : 'bg-white text-ink-900'
            } ${isDimmed ? 'opacity-30' : 'opacity-100'}`}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}
