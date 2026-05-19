'use client';

import { createContext, useContext, useOptimistic, useTransition, type TransitionStartFunction } from 'react';
import type { Player } from '@/lib/db';
import { AdminChip } from '@/components/admin/AdminShell';
import { ListRail, ListRailItem } from '@/components/admin/ListRail';

type DiaThuRailCtx = {
  addOptimistic: (player: Player) => void;
  startTransition: TransitionStartFunction;
  isPending: boolean;
};

const Ctx = createContext<DiaThuRailCtx | null>(null);

export function useDiaThuRail(): DiaThuRailCtx {
  const value = useContext(Ctx);
  if (!value) throw new Error('useDiaThuRail must be used inside DiaThuProvider');
  return value;
}

const initials = (n: string) =>
  n.split(' ').map(w => w[0]).filter(Boolean).slice(0, 2).join('').toUpperCase();

export default function DiaThuProvider({
  initial,
  children,
}: {
  initial: Player[];
  children: React.ReactNode;
}) {
  const [optimistic, addOptimistic] = useOptimistic<Player[], Player>(
    initial,
    (current, next) => [...current, next],
  );
  const [isPending, startTransition] = useTransition();

  return (
    <Ctx.Provider value={{ addOptimistic, startTransition, isPending }}>
      <div className="flex">
        <ListRail add={{ href: '/admin/dia-thu/them', label: 'Đĩa thủ mới' }}>
          {optimistic.map(p => {
            const isPendingRow = p.id.startsWith('optimistic-');
            const body = (
              <div className={`flex items-center gap-2.5 ${isPendingRow ? 'opacity-60' : ''}`}>
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-current bg-yellow-500 font-display text-[11px] font-black italic text-ink-900">
                  {initials(p.name)}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-sans text-[12px] font-extrabold tracking-tight">{p.name}</div>
                  <div className="mt-0.5 font-sans text-[10px] font-bold opacity-80">
                    {p.role}{p.number ? ` · #${p.number}` : ''}
                  </div>
                </div>
                <AdminChip variant={p.gender === 'female' ? 'paper' : 'soft'}>
                  {p.gender === 'female' ? 'NỮ' : 'NAM'}
                </AdminChip>
              </div>
            );
            if (isPendingRow) {
              return (
                <div key={p.id} className="mb-1.5 block rounded-xl border-2 border-transparent bg-white px-3 py-2.5">
                  {body}
                </div>
              );
            }
            return (
              <ListRailItem key={p.id} href={`/admin/dia-thu/${p.id}/sua`}>
                {body}
              </ListRailItem>
            );
          })}
          {optimistic.length === 0 && (
            <div className="px-3 py-6 text-center font-sans text-[12px] font-medium text-ink-500">
              Chưa có đĩa thủ nào.
            </div>
          )}
        </ListRail>
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </Ctx.Provider>
  );
}
