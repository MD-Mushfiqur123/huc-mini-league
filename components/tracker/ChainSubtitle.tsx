'use client';

import type { ChainState } from '@/lib/tracker-chain';

export function ChainSubtitle({ chain }: { chain: ChainState }) {
  let text = '';
  switch (chain.step) {
    case 'idle':              text = ''; break;
    case 'pick_scorer':       text = 'Ai ghi bàn?'; break;
    case 'pick_assist':       text = 'Ai assist?'; break;
    case 'pick_call_scorer':  text = 'Ai ghi bàn?'; break;
    case 'pick_call_thrower': text = 'Ai mất đĩa?'; break;
    case 'pick_thrower':      text = 'Ai mất đĩa?'; break;
    case 'pick_block':        text = 'Ai block?'; break;
    case 'pick_solo':         text = chain.action === 'dr' ? 'Ai làm rớt?' : 'Ai bị Stalled?'; break;
  }

  if (!text) return null;
  return (
    <div className="rounded-lg border-2 border-ink-900 bg-yellow-500 px-3 py-2 text-center font-sans text-[14px] font-extrabold uppercase tracking-wider text-ink-900 shadow-[0_2px_0_var(--color-ink-900)]">
      {text}
    </div>
  );
}
