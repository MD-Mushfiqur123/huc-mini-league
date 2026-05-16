'use client';

import { useEffect, useState } from 'react';
import { trackerDb, newClientUuid, type CachedPoint } from '@/lib/idb/db';
import { enqueue, flushOutbox } from '@/lib/idb/outbox';
import { AdminButton, AdminChip } from '@/components/admin/AdminShell';

type RosterEntry = { player_id: string; name: string; team: 'green' | 'red' };

type InitialProps = {
  matchId: number;
  roundNumber: number;
  matchNumber: number;
  date: string;
  greenScore: number;
  redScore: number;
  status: string;
  roster: RosterEntry[];
  points: CachedPoint[];
};

type Tally = { g: number; a: number; b: number; ta: number; d: number; stl: number; c: number };

const emptyTally = (): Tally => ({ g: 0, a: 0, b: 0, ta: 0, d: 0, stl: 0, c: 0 });

type Phase =
  | { kind: 'IDLE' }
  | { kind: 'LINE_SELECT'; green: string[]; red: string[] };

export default function Tracker({ initial }: { initial: InitialProps }) {
  const [phase, setPhase] = useState<Phase>({ kind: 'IDLE' });
  const [points, setPoints] = useState<CachedPoint[]>(initial.points);
  const [greenScore, setGreenScore] = useState(initial.greenScore);
  const [redScore, setRedScore] = useState(initial.redScore);

  useEffect(() => {
    void trackerDb().matchCache.put({
      matchId: initial.matchId,
      roster: initial.roster,
      points,
      greenScore,
      redScore,
      lastSyncedAt: Date.now(),
    });
    void flushOutbox(initial.matchId);
  }, []);

  useEffect(() => {
    const t = setInterval(() => { void flushOutbox(initial.matchId); }, 30_000);
    const on = () => { void flushOutbox(initial.matchId); };
    window.addEventListener('online', on);
    return () => { clearInterval(t); window.removeEventListener('online', on); };
  }, []);

  const greenPool = initial.roster.filter(r => r.team === 'green');
  const redPool   = initial.roster.filter(r => r.team === 'red');

  function startLineSelect() {
    setPhase({ kind: 'LINE_SELECT', green: [], red: [] });
  }

  function toggle(team: 'green' | 'red', pid: string) {
    setPhase(prev => {
      if (prev.kind !== 'LINE_SELECT') return prev;
      const arr = prev[team];
      const next = arr.includes(pid) ? arr.filter(x => x !== pid) : (arr.length < 5 ? [...arr, pid] : arr);
      return { ...prev, [team]: next };
    });
  }

  if (phase.kind === 'IDLE') {
    return (
      <div className="flex flex-col gap-4 px-4 py-5">
        <ScoreHeader green={greenScore} red={redScore} />
        <AdminButton fullWidth size="lg" variant="primary" onClick={startLineSelect}>
          Bắt đầu điểm {points.length + 1}
        </AdminButton>
        <History points={points} onPopLast={() => { void popLast(initial.matchId, setPoints, setGreenScore, setRedScore); }} />
      </div>
    );
  }

  if (phase.kind === 'LINE_SELECT') {
    return (
      <div className="flex flex-col gap-4 px-4 py-5">
        <ScoreHeader green={greenScore} red={redScore} />
        <h3 className="font-sans text-[11px] font-extrabold uppercase tracking-wider text-ink-500">TURTLE · chọn 5</h3>
        <LineGrid pool={greenPool} chosen={phase.green} onTap={pid => toggle('green', pid)} />
        <h3 className="font-sans text-[11px] font-extrabold uppercase tracking-wider text-ink-500">DRAGON · chọn 5</h3>
        <LineGrid pool={redPool} chosen={phase.red} onTap={pid => toggle('red', pid)} />
        <div className="flex gap-2">
          <AdminButton fullWidth variant="ghost" onClick={() => setPhase({ kind: 'IDLE' })}>Huỷ</AdminButton>
          <AdminButton
            fullWidth
            variant="primary"
            onClick={() => {/* Task 20 will implement */}}
          >
            Vào sân ({phase.green.length}/5 · {phase.red.length}/5)
          </AdminButton>
        </div>
      </div>
    );
  }

  return null;
}

function ScoreHeader({ green, red }: { green: number; red: number }) {
  return (
    <div className="flex items-center justify-between rounded-xl border-2 border-ink-900 bg-yellow-500 px-4 py-3 shadow-[0_2px_0_var(--color-ink-900)]">
      <span className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-900">TURTLE</span>
      <span className="font-num text-3xl font-black italic">{green} – {red}</span>
      <span className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-900">DRAGON</span>
    </div>
  );
}

function LineGrid({ pool, chosen, onTap }: { pool: RosterEntry[]; chosen: string[]; onTap: (pid: string) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {pool.map(p => {
        const on = chosen.includes(p.player_id);
        return (
          <button
            key={p.player_id}
            type="button"
            onClick={() => onTap(p.player_id)}
            className={`rounded-xl border-2 px-3 py-2.5 font-sans text-[13px] font-bold tracking-tight no-underline ${on ? 'border-ink-900 bg-green-500 text-white shadow-[0_2px_0_var(--color-ink-900)]' : 'border-ink-200 bg-white text-ink-900'}`}
          >
            {p.name}
          </button>
        );
      })}
    </div>
  );
}

function History({ points, onPopLast }: { points: CachedPoint[]; onPopLast: () => void }) {
  if (points.length === 0) return null;
  return (
    <div className="flex flex-col gap-2">
      <h3 className="font-sans text-[11px] font-extrabold uppercase tracking-wider text-ink-500">Lịch sử ({points.length})</h3>
      {points.slice().reverse().map(p => (
        <div key={p.point_number} className="flex items-center justify-between rounded-lg border border-ink-200 bg-white px-3 py-2">
          <span className="font-sans text-[12px] font-bold text-ink-900">Điểm {p.point_number}</span>
          <AdminChip variant={p.scoring_team === 'green' ? 'green' : 'red'}>
            {p.is_callahan ? 'CAL' : 'GOAL'} {p.scoring_team === 'green' ? 'TURTLE' : 'DRAGON'}
          </AdminChip>
        </div>
      ))}
      <AdminButton variant="ghost" onClick={onPopLast}>Hoàn tác điểm cuối</AdminButton>
    </div>
  );
}

async function popLast(matchId: number, setPoints: (p: CachedPoint[]) => void, setG: (n: number) => void, setR: (n: number) => void) {
  const cache = await trackerDb().matchCache.get(matchId);
  if (!cache || cache.points.length === 0) return;
  const next = cache.points.slice(0, -1);
  await trackerDb().matchCache.update(matchId, { points: next });
  setPoints(next);
  setG(next.filter(p => p.scoring_team === 'green').length);
  setR(next.filter(p => p.scoring_team === 'red').length);
  await enqueue({ matchId, op: { op: 'DELETE', target: 'last' }, client_uuid: newClientUuid() });
  void flushOutbox(matchId);
}
