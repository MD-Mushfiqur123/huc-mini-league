'use client';

import type { ChainState } from '@/lib/tracker-chain';

type Player = { player_id: string; name: string };

export function ChainSubtitle({ chain, roster }: { chain: ChainState; roster: readonly Player[] }) {
  const nameOf = (pid: string) => roster.find(r => r.player_id === pid)?.name ?? pid;

  let text = '';
  switch (chain.step) {
    case 'idle':              text = ''; break;
    case 'pick_scorer':       text = 'SCORE → ai ghi bàn?'; break;
    case 'pick_assist':       text = `${nameOf(chain.scorer)} ✓ · ai chuyền cuối?`; break;
    case 'pick_call_scorer':  text = 'CAL → ai chặn & ghi?'; break;
    case 'pick_call_thrower': text = `${nameOf(chain.scorer)} ✓ CAL · ai mất đĩa?`; break;
    case 'pick_thrower':      text = 'TA → ai mất đĩa?'; break;
    case 'pick_block':        text = `${nameOf(chain.thrower)} ✓ TA · ai chặn được?`; break;
    case 'pick_solo':         text = chain.action === 'dr' ? 'DROP → ai làm rớt?' : 'STEAL → ai cướp?'; break;
  }

  if (!text) return null;
  return (
    <div className="rounded-lg border-2 border-ink-900 bg-yellow-500 px-3 py-2 text-center font-sans text-[12px] font-extrabold uppercase tracking-wider text-ink-900 shadow-[0_2px_0_var(--color-ink-900)]">
      {text}
    </div>
  );
}
