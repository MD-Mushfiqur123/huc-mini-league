'use client';

import { useRef } from 'react';

type Player = { player_id: string; name: string };

type Props = {
  team: 'green' | 'red';
  line: string[];
  roster: readonly Player[];
  selected: string | null;
  dim: boolean;
  subbedIn: ReadonlySet<string>;
  showSkip: boolean;
  skipLabel?: string;
  onTap: (pid: string) => void;
  onLongPress: (pid: string) => void;
  onSkip?: () => void;
};

const LONG_PRESS_MS = 500;

export function TileGrid({
  team, line, roster, selected, dim, subbedIn,
  showSkip, skipLabel, onTap, onLongPress, onSkip,
}: Props) {
  const longPressTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const longPressFired = useRef<Set<string>>(new Set());

  const startPress = (pid: string) => {
    longPressFired.current.delete(pid);
    const t = setTimeout(() => {
      longPressFired.current.add(pid);
      onLongPress(pid);
    }, LONG_PRESS_MS);
    longPressTimers.current.set(pid, t);
  };

  const cancelPress = (pid: string) => {
    const t = longPressTimers.current.get(pid);
    if (t) clearTimeout(t);
    longPressTimers.current.delete(pid);
  };

  const handleClick = (pid: string) => {
    if (longPressFired.current.has(pid)) {
      longPressFired.current.delete(pid);
      return;
    }
    onTap(pid);
  };

  const palette = team === 'green'
    ? { border: 'border-green-700', bg: 'bg-green-100', text: 'text-green-700' }
    : { border: 'border-red-500',   bg: 'bg-red-100',   text: 'text-red-500' };

  return (
    <div className="grid grid-cols-3 gap-2">
      {line.map(pid => {
        const name = roster.find(r => r.player_id === pid)?.name ?? pid;
        const isSelected = selected === pid;
        const isSubIn = subbedIn.has(pid);
        return (
          <button
            key={pid}
            type="button"
            data-selected={isSelected}
            data-dim={dim}
            onPointerDown={() => startPress(pid)}
            onPointerUp={() => cancelPress(pid)}
            onPointerLeave={() => cancelPress(pid)}
            onClick={() => handleClick(pid)}
            className={`relative rounded-full border-2 px-3 py-3 font-sans text-[12px] font-extrabold ${
              isSelected
                ? 'border-ink-900 bg-ink-900 text-white'
                : `${palette.border} ${palette.bg} ${palette.text}`
            } ${dim ? 'opacity-25' : 'opacity-100'}`}
          >
            <span data-testid="tile-name">{name}</span>
            {isSubIn && (
              <span
                data-testid={`subbed-in-${pid}`}
                aria-label="subbed in"
                className="absolute -top-1.5 -right-1.5 inline-flex h-4 w-4 items-center justify-center rounded-full bg-ink-900 text-[9px] font-black text-white"
              >
                ↔
              </span>
            )}
          </button>
        );
      })}
      {showSkip && (
        <button
          type="button"
          onClick={onSkip}
          className="rounded-full border-2 border-dashed border-ink-900 bg-white px-3 py-3 font-sans text-[12px] font-extrabold text-ink-900"
        >
          {skipLabel ?? 'SKIP'}
        </button>
      )}
    </div>
  );
}
