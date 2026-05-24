'use client';

import { sortByName } from '@/lib/tracker-line-order';

type Player = { player_id: string; name: string; team: 'green' | 'red' };

type Props = {
  team: 'green' | 'red';
  outgoingPid: string;
  roster: readonly Player[];
  currentLine: readonly string[];
  onPick: (incomingPid: string) => void;
  onCancel: () => void;
};

export function SubPicker({ team, outgoingPid, roster, currentLine, onPick, onCancel }: Props) {
  const teamPool = roster.filter(r => r.team === team).filter(r => !currentLine.includes(r.player_id));
  const sortedIds = sortByName(teamPool.map(p => p.player_id), teamPool);
  const outgoingName = roster.find(r => r.player_id === outgoingPid)?.name ?? outgoingPid;

  return (
    <div className="flex flex-col gap-3">
      <h3 className="font-sans text-[12px] font-extrabold uppercase tracking-wider text-ink-500">
        Thay {outgoingName} · chọn người vào
      </h3>
      <div className="grid grid-cols-3 gap-2">
        {sortedIds.map(pid => {
          const name = teamPool.find(p => p.player_id === pid)?.name ?? pid;
          return (
            <button
              key={pid}
              type="button"
              onClick={() => onPick(pid)}
              className="rounded-full border-2 border-ink-900 bg-white px-3 py-3 font-sans text-[12px] font-extrabold text-ink-900 shadow-[0_2px_0_var(--color-ink-900)]"
            >
              {name}
            </button>
          );
        })}
      </div>
      <button
        type="button"
        onClick={onCancel}
        className="rounded-lg border-2 border-ink-900 bg-white px-3 py-2 font-sans text-[12px] font-extrabold uppercase tracking-wider text-ink-900"
      >
        Huỷ
      </button>
    </div>
  );
}
