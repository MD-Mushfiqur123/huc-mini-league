'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { trackerDb, newClientUuid, type CachedPoint, type OutboxRow } from '@/lib/idb/db';
import { enqueue, flushOutbox, retryFailed } from '@/lib/idb/outbox';
import { AdminButton, AdminChip } from '@/components/admin/AdminShell';
import { derivePointSummary } from '@/lib/tracker-summary';
import { applyTap, applyStamps, emptyTally, buildPairedStamps, type Tally, type StampEvent } from '@/lib/tracker-stamps';

const LINE_CAP: number = process.env.NEXT_PUBLIC_LIFT_LINE_CAP === '1' ? Infinity : 5;

type RosterEntry = { player_id: string; name: string; team: 'green' | 'red' };

type InitialProps = {
  matchId: number;
  weekNumber: number;
  matchNumber: number;
  date: string;
  greenScore: number;
  redScore: number;
  status: string;
  roster: RosterEntry[];
  points: CachedPoint[];
};

type TallyEvent =
  | { type: 'stamp'; stamps: StampEvent[] }
  | { type: 'sub'; team: 'green' | 'red'; prevLine: string[]; prevParticipants: string[] };

type ActivePoint = {
  kind: 'ACTIVE_POINT';
  lineGreen: string[];
  lineRed: string[];
  participantsGreen: string[];
  participantsRed: string[];
  tallies: Record<string, Tally>;
  eventStack: TallyEvent[];
};

type Phase =
  | { kind: 'IDLE' }
  | { kind: 'LINE_SELECT'; green: string[]; red: string[] }
  | ActivePoint
  | { kind: 'GOAL_PROMPT'; scorer: string; activePoint: ActivePoint }
  | { kind: 'CALLAHAN_PROMPT'; scorer: string; scorerTeam: 'green' | 'red'; activePoint: ActivePoint }
  | { kind: 'ASSIST_PROMPT'; assister: string; activePoint: ActivePoint }
  | { kind: 'BLOCK_PROMPT'; defender: string; activePoint: ActivePoint }
  | { kind: 'THROWAWAY_PROMPT'; thrower: string; activePoint: ActivePoint }
  | {
      kind: 'REVIEW_POINT';
      committedPointNumber: number;
      scorerTeam: 'green' | 'red';
      activePointSnapshot: ActivePoint;
      pairedStamps: StampEvent[];
    };

export default function Tracker({ initial }: { initial: InitialProps }) {
  const [phase, setPhase] = useState<Phase>({ kind: 'IDLE' });
  const [points, setPoints] = useState<CachedPoint[]>(initial.points);
  const [greenScore, setGreenScore] = useState(initial.greenScore);
  const [redScore, setRedScore] = useState(initial.redScore);
  const [subFor, setSubFor] = useState<{ pid: string; team: 'green' | 'red' } | null>(null);
  const [editingPointNumber, setEditingPointNumber] = useState<number | null>(null);
  const [finishState, setFinishState] = useState<'idle' | 'pending' | 'done'>('idle');
  const [failedOps, setFailedOps] = useState<OutboxRow[]>([]);
  const [retrying, setRetrying] = useState(false);

  const [recentBumps, setRecentBumps] = useState<Record<string, { delta: 1 | -1; nonce: number }>>({});
  const bumpTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  type BumpKey = keyof Tally | 'name';
  const bumpRecent = useCallback((pid: string, key: BumpKey, delta: 1 | -1) => {
    const k = `${pid}:${key}`;
    setRecentBumps(prev => {
      const prevNonce = prev[k]?.nonce ?? 0;
      return { ...prev, [k]: { delta, nonce: prevNonce + 1 } };
    });
    const existing = bumpTimers.current.get(k);
    if (existing) clearTimeout(existing);
    const t = setTimeout(() => {
      setRecentBumps(prev => {
        if (!(k in prev)) return prev;
        const rest = { ...prev };
        delete rest[k];
        return rest;
      });
      bumpTimers.current.delete(k);
    }, 1200);
    bumpTimers.current.set(k, t);
  }, []);

  useEffect(() => {
    const timers = bumpTimers.current;
    return () => {
      timers.forEach(t => clearTimeout(t));
      timers.clear();
    };
  }, []);

  const cooldowns = useRef<Map<string, number>>(new Map());

  const COOLDOWN_MS = 5000;

  const setCooldown = useCallback((pid: string, key: keyof Tally) => {
    cooldowns.current.set(`${pid}:${key}`, Date.now() + COOLDOWN_MS);
  }, []);

  const isLocked = useCallback((pid: string, key: keyof Tally) => {
    const expiry = cooldowns.current.get(`${pid}:${key}`);
    return !!(expiry && expiry > Date.now());
  }, []);

  const clearCooldown = useCallback((pid: string, key: keyof Tally) => {
    cooldowns.current.delete(`${pid}:${key}`);
  }, []);

  const refreshFailed = async () => {
    const rows = await trackerDb().outbox
      .where({ matchId: initial.matchId, status: 'failed' })
      .toArray();
    setFailedOps(rows);
  };

  useEffect(() => {
    void trackerDb().matchCache.put({
      matchId: initial.matchId,
      roster: initial.roster,
      points,
      greenScore,
      redScore,
      lastSyncedAt: Date.now(),
    });
    void flushOutbox(initial.matchId).then(refreshFailed);
  }, []);

  useEffect(() => {
    const t = setInterval(async () => {
      await flushOutbox(initial.matchId);
      await refreshFailed();
    }, 30_000);
    const on = async () => {
      await flushOutbox(initial.matchId);
      await refreshFailed();
    };
    window.addEventListener('online', on);
    return () => { clearInterval(t); window.removeEventListener('online', on); };
  }, []);

  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.data?.type === 'huc-flush') void flushOutbox(initial.matchId);
    };
    navigator.serviceWorker?.addEventListener('message', onMsg);
    return () => navigator.serviceWorker?.removeEventListener('message', onMsg);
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
      const next = arr.includes(pid) ? arr.filter(x => x !== pid) : (arr.length < LINE_CAP ? [...arr, pid] : arr);
      return { ...prev, [team]: next };
    });
  }

  function takeField() {
    setPhase(prev => {
      if (prev.kind !== 'LINE_SELECT') return prev;
      const ready = LINE_CAP === Infinity
        ? prev.green.length > 0 && prev.red.length > 0
        : prev.green.length === LINE_CAP && prev.red.length === LINE_CAP;
      if (!ready) return prev;
      return {
        kind: 'ACTIVE_POINT',
        lineGreen: prev.green,
        lineRed: prev.red,
        participantsGreen: [...prev.green],
        participantsRed:   [...prev.red],
        tallies: {},
        eventStack: [],
      };
    });
    cooldowns.current.clear();
  }

  function commitPoint(
    activePoint: ActivePoint,
    scorer: string,
    scorerTeam: 'green' | 'red',
    assist: string | null,
    callahan: boolean,
    callahanThrower: string | null,
  ) {
    const withScore = applyTap(activePoint.tallies, scorer, 'g', +1);
    const withAssist = assist ? applyTap(withScore, assist, 'a', +1) : withScore;
    const withCallahan = callahan ? applyTap(withAssist, scorer, 'c', +1) : withAssist;
    const withCallahanTA = (callahan && callahanThrower)
      ? applyTap(withCallahan, callahanThrower, 'ta', +1)
      : withCallahan;

    if (editingPointNumber !== null) {
      const existing = points.find(p => p.point_number === editingPointNumber);
      if (!existing) {
        setEditingPointNumber(null);
        setPhase({ kind: 'IDLE' });
        return;
      }
      const updated: CachedPoint = {
        point_number: editingPointNumber,
        scoring_team: scorerTeam,
        is_callahan: callahan ? 1 : 0,
        participants_green: activePoint.participantsGreen,
        participants_red:   activePoint.participantsRed,
        tallies: withCallahanTA,
        client_uuid: existing.client_uuid,
      };
      const newPoints = points.map(p => p.point_number === editingPointNumber ? updated : p);
      setPoints(newPoints);
      setGreenScore(newPoints.filter(p => p.scoring_team === 'green').length);
      setRedScore(newPoints.filter(p => p.scoring_team === 'red').length);
      void trackerDb().matchCache.update(initial.matchId, { points: newPoints });
      void enqueue({
        matchId: initial.matchId,
        op: { op: 'PATCH', pointNumber: editingPointNumber, payload: updated },
        client_uuid: newClientUuid(),
      });
      void requestBackgroundSync(initial.matchId);
      void flushOutbox(initial.matchId);
      setEditingPointNumber(null);
      setPhase({ kind: 'IDLE' });
      return;
    }

    const point: CachedPoint = {
      point_number: points.length + 1,
      scoring_team: scorerTeam,
      is_callahan: callahan ? 1 : 0,
      participants_green: activePoint.participantsGreen,
      participants_red:   activePoint.participantsRed,
      tallies: withCallahanTA,
      client_uuid: newClientUuid(),
    };

    const newPoints = [...points, point];
    setPoints(newPoints);
    setGreenScore(newPoints.filter(p => p.scoring_team === 'green').length);
    setRedScore(newPoints.filter(p => p.scoring_team === 'red').length);

    void trackerDb().matchCache.update(initial.matchId, { points: newPoints });
    void enqueue({ matchId: initial.matchId, op: { op: 'POST', payload: point }, client_uuid: point.client_uuid });
    void requestBackgroundSync(initial.matchId);
    void flushOutbox(initial.matchId);

    const pairedStamps = buildPairedStamps({
      scorer,
      assist,
      callahan,
      callahanThrower,
    });
    pairedStamps.forEach(s => {
      bumpRecent(s.pid, s.key, +1);
      setCooldown(s.pid, s.key);
    });

    setPhase({
      kind: 'REVIEW_POINT',
      committedPointNumber: point.point_number,
      scorerTeam,
      activePointSnapshot: activePoint,
      pairedStamps,
    });
  }

  if (phase.kind === 'IDLE') {
    const hasFailed = failedOps.length > 0;
    return (
      <div className="flex flex-col gap-4 px-4 py-5">
        {points.length > 0 && finishState !== 'done' && (
          <AdminButton
            fullWidth
            variant="ink"
            disabled={finishState === 'pending' || hasFailed}
            onClick={async () => {
              if (!confirm('Kết thúc trận này? Cấu hình sẽ không thể thay đổi.')) return;
              setFinishState('pending');
              await enqueue({ matchId: initial.matchId, op: { op: 'FINISH' }, client_uuid: newClientUuid() });
              void requestBackgroundSync(initial.matchId);
              await flushOutbox(initial.matchId);
              await refreshFailed();
              setFinishState('done');
            }}
          >
            {finishState === 'pending'
              ? 'Đang kết thúc…'
              : hasFailed
                ? 'Có điểm chưa lưu — không thể kết thúc'
                : 'Kết thúc trận'}
          </AdminButton>
        )}
        <ScoreHeader green={greenScore} red={redScore} />
        {hasFailed && (
          <FailedOutboxBanner
            failed={failedOps}
            retrying={retrying}
            onRetry={async () => {
              setRetrying(true);
              try {
                await retryFailed(initial.matchId);
                await refreshFailed();
              } finally {
                setRetrying(false);
              }
            }}
          />
        )}
        {finishState !== 'done' && (
          <AdminButton fullWidth size="lg" variant="primary" onClick={startLineSelect}>
            Bắt đầu điểm {points.length + 1}
          </AdminButton>
        )}
        {finishState === 'done' && (
          <div className="rounded-xl border-2 border-ink-900 bg-green-100 px-4 py-3 font-sans text-[13px] font-extrabold text-green-700 shadow-[0_2px_0_var(--color-ink-900)]">
            ✓ Đã kết thúc trận. Tỷ số {greenScore} – {redScore}.
          </div>
        )}
        <History points={points} roster={initial.roster} onPopLast={() => {
          cooldowns.current.clear();
          void popLast(initial.matchId, setPoints, setGreenScore, setRedScore);
        }} />
      </div>
    );
  }

  if (phase.kind === 'LINE_SELECT') {
    const lastPoint = points[points.length - 1];
    const ls = phase;
    const copyGreen = lastPoint
      ? () => setPhase({ ...ls, green: lastPoint.participants_green.slice(0, 5) })
      : null;
    const copyRed = lastPoint
      ? () => setPhase({ ...ls, red: lastPoint.participants_red.slice(0, 5) })
      : null;
    return (
      <div className="flex flex-col gap-4 px-4 py-5">
        <ScoreHeader green={greenScore} red={redScore} />
        <div className="flex items-center justify-between">
          <h3 className="font-sans text-[11px] font-extrabold uppercase tracking-wider text-green-700">TURTLE · chọn 5</h3>
          {copyGreen && (
            <button
              type="button"
              onClick={copyGreen}
              className="font-sans text-[11px] font-extrabold uppercase tracking-wider text-green-700 underline"
            >
              ↻ Y hệt điểm trước
            </button>
          )}
        </div>
        <LineGrid team="green" pool={greenPool} chosen={phase.green} onTap={pid => toggle('green', pid)} />
        <div className="flex items-center justify-between">
          <h3 className="font-sans text-[11px] font-extrabold uppercase tracking-wider text-red-500">DRAGON · chọn 5</h3>
          {copyRed && (
            <button
              type="button"
              onClick={copyRed}
              className="font-sans text-[11px] font-extrabold uppercase tracking-wider text-red-500 underline"
            >
              ↻ Y hệt điểm trước
            </button>
          )}
        </div>
        <LineGrid team="red" pool={redPool} chosen={phase.red} onTap={pid => toggle('red', pid)} />
        <div className="flex gap-2">
          <AdminButton fullWidth variant="ghost" onClick={() => setPhase({ kind: 'IDLE' })}>Huỷ</AdminButton>
          <AdminButton fullWidth variant="primary" onClick={takeField}>
            {LINE_CAP === Infinity
              ? `Vào sân (${phase.green.length} · ${phase.red.length})`
              : `Vào sân (${phase.green.length}/5 · ${phase.red.length}/5)`}
          </AdminButton>
        </div>
      </div>
    );
  }

  if (phase.kind === 'ACTIVE_POINT') {
    const ap = phase;

    // Sub picker takes precedence when activated mid-point.
    if (subFor) {
      const teamPool = subFor.team === 'green'
        ? initial.roster.filter(r => r.team === 'green').filter(r => !ap.lineGreen.includes(r.player_id))
        : initial.roster.filter(r => r.team === 'red').filter(r => !ap.lineRed.includes(r.player_id));
      const swap = (newPid: string) => {
        const isGreen = subFor.team === 'green';
        const prevLine = isGreen ? ap.lineGreen : ap.lineRed;
        const prevParticipants = isGreen ? ap.participantsGreen : ap.participantsRed;
        const nextLine = prevLine.map(x => x === subFor.pid ? newPid : x);
        const nextParticipants = prevParticipants.includes(newPid)
          ? prevParticipants
          : [...prevParticipants, newPid];
        const subEvent: TallyEvent = {
          type: 'sub',
          team: subFor.team,
          prevLine,
          prevParticipants,
        };
        if (isGreen) {
          setPhase({
            ...ap,
            lineGreen: nextLine,
            participantsGreen: nextParticipants,
            eventStack: [...ap.eventStack, subEvent],
          });
        } else {
          setPhase({
            ...ap,
            lineRed: nextLine,
            participantsRed: nextParticipants,
            eventStack: [...ap.eventStack, subEvent],
          });
        }
        bumpRecent(newPid, 'name', +1);
        setSubFor(null);
      };
      return (
        <div className="flex flex-col gap-3 px-4 py-5">
          <h3 className="font-sans text-[12px] font-extrabold uppercase tracking-wider text-ink-500">Thay người vào</h3>
          <div className="grid grid-cols-2 gap-2">
            {teamPool.map(p => (
              <button key={p.player_id} type="button" onClick={() => swap(p.player_id)} className="rounded-xl border-2 border-ink-900 bg-white px-3 py-2.5 font-sans text-[13px] font-bold text-ink-900 shadow-[0_2px_0_var(--color-ink-900)]">
                {p.name}
              </button>
            ))}
          </div>
          <AdminButton variant="ghost" onClick={() => setSubFor(null)}>Huỷ</AdminButton>
        </div>
      );
    }

    const tap = (pid: string, key: keyof Tally) => {
      if (isLocked(pid, key)) return;
      if (key === 'g') {
        setPhase({ kind: 'GOAL_PROMPT', scorer: pid, activePoint: ap });
        return;
      }
      if (key === 'a') {
        setPhase({ kind: 'ASSIST_PROMPT', assister: pid, activePoint: ap });
        return;
      }
      if (key === 'b') {
        setPhase({ kind: 'BLOCK_PROMPT', defender: pid, activePoint: ap });
        return;
      }
      if (key === 'ta') {
        setPhase({ kind: 'THROWAWAY_PROMPT', thrower: pid, activePoint: ap });
        return;
      }
      setPhase({
        ...ap,
        tallies: applyTap(ap.tallies, pid, key, +1),
        eventStack: [...ap.eventStack, { type: 'stamp', stamps: [{ pid, key }] }],
      });
      bumpRecent(pid, key, +1);
      setCooldown(pid, key);
    };
    const undoTap = () => {
      if (ap.eventStack.length === 0) return;
      const last = ap.eventStack[ap.eventStack.length - 1];
      const remaining = ap.eventStack.slice(0, -1);
      if (last.type === 'stamp') {
        let nextTallies = ap.tallies;
        last.stamps.forEach(s => {
          nextTallies = applyTap(nextTallies, s.pid, s.key, -1);
          bumpRecent(s.pid, s.key, -1);
          clearCooldown(s.pid, s.key);
        });
        setPhase({
          ...ap,
          tallies: nextTallies,
          eventStack: remaining,
        });
        return;
      }
      // sub — pulse the player returning to the line (subbed-out being restored),
      // since the subbed-in player's row unmounts on undo and would never render its pulse.
      const currentLine = last.team === 'green' ? ap.lineGreen : ap.lineRed;
      const subbedOutPid = last.prevLine.find(pid => !currentLine.includes(pid));
      if (subbedOutPid) bumpRecent(subbedOutPid, 'name', -1);
      if (last.team === 'green') {
        setPhase({
          ...ap,
          lineGreen: last.prevLine,
          participantsGreen: last.prevParticipants,
          eventStack: remaining,
        });
      } else {
        setPhase({
          ...ap,
          lineRed: last.prevLine,
          participantsRed: last.prevParticipants,
          eventStack: remaining,
        });
      }
    };
    const onSub = (pid: string) => {
      const team = ap.lineGreen.includes(pid) ? 'green' : 'red';
      setSubFor({ pid, team });
    };
    return (
      <div className="flex flex-col gap-3 px-4 py-5">
        <ScoreHeader green={greenScore} red={redScore} />
        <div className="font-sans text-[11px] font-extrabold uppercase tracking-wider text-ink-500">
          Điểm {points.length + 1} · Đang diễn
        </div>
        <PlayerRows team="green" line={ap.lineGreen} tallies={ap.tallies} roster={initial.roster} onTap={tap} onSub={onSub} recentBumps={recentBumps} />
        <PlayerRows team="red"   line={ap.lineRed}   tallies={ap.tallies} roster={initial.roster} onTap={tap} onSub={onSub} recentBumps={recentBumps} />
        <div className="flex gap-2">
          <AdminButton fullWidth variant="ghost" onClick={undoTap} disabled={ap.eventStack.length === 0}>↶ Undo thao tác cuối</AdminButton>
        </div>
      </div>
    );
  }

  if (phase.kind === 'GOAL_PROMPT') {
    const gp = phase;
    const scorerTeam: 'green' | 'red' = gp.activePoint.lineGreen.includes(gp.scorer) ? 'green' : 'red';
    const teammates = (scorerTeam === 'green' ? gp.activePoint.lineGreen : gp.activePoint.lineRed)
      .filter(p => p !== gp.scorer);

    const commit = (assist: string | null) =>
      commitPoint(gp.activePoint, gp.scorer, scorerTeam, assist, false, null);

    const scorerName = initial.roster.find(r => r.player_id === gp.scorer)?.name ?? gp.scorer;
    return (
      <div className="flex flex-col gap-3 px-4 py-5">
        <ScoreHeader green={greenScore} red={redScore} />
        <div className="rounded-xl border-2 border-ink-900 bg-yellow-500 px-4 py-3 shadow-[0_2px_0_var(--color-ink-900)]">
          <span className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-900">GOAL</span>
          <div className="font-display text-xl font-black italic">{scorerName} ({scorerTeam === 'green' ? 'TURTLE' : 'DRAGON'})</div>
        </div>
        <h3 className="font-sans text-[11px] font-extrabold uppercase tracking-wider text-ink-500">Ai chuyền cuối?</h3>
        <div className="grid grid-cols-2 gap-2">
          {teammates.map(pid => {
            const name = initial.roster.find(r => r.player_id === pid)?.name ?? pid;
            return (
              <button
                key={pid}
                type="button"
                onClick={() => commit(pid)}
                className="rounded-xl border-2 border-ink-900 bg-white px-3 py-2.5 font-sans text-[13px] font-bold text-ink-900 shadow-[0_2px_0_var(--color-ink-900)]"
              >
                {name}
              </button>
            );
          })}
        </div>
        <AdminButton
          fullWidth
          variant="danger"
          onClick={() => setPhase({ kind: 'CALLAHAN_PROMPT', scorer: gp.scorer, scorerTeam, activePoint: gp.activePoint })}
        >
          ⚡ Callahan
        </AdminButton>
        <AdminButton variant="ghost" onClick={() => setPhase(gp.activePoint)}>Quay lại điểm</AdminButton>
      </div>
    );
  }

  if (phase.kind === 'CALLAHAN_PROMPT') {
    const cp = phase;
    const opposingLine = cp.scorerTeam === 'green' ? cp.activePoint.lineRed : cp.activePoint.lineGreen;
    const scorerName = initial.roster.find(r => r.player_id === cp.scorer)?.name ?? cp.scorer;

    const pickThrower = (thrower: string) => {
      commitPoint(cp.activePoint, cp.scorer, cp.scorerTeam, null, true, thrower);
    };

    return (
      <div className="flex flex-col gap-3 px-4 py-5">
        <ScoreHeader green={greenScore} red={redScore} />
        <div className="rounded-xl border-2 border-ink-900 bg-yellow-500 px-4 py-3 shadow-[0_2px_0_var(--color-ink-900)]">
          <span className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-900">CALLAHAN</span>
          <div className="font-display text-xl font-black italic">{scorerName} ({cp.scorerTeam === 'green' ? 'TURTLE' : 'DRAGON'})</div>
        </div>
        <h3 className="font-sans text-[11px] font-extrabold uppercase tracking-wider text-ink-500">Ai mất đĩa?</h3>
        <div className="grid grid-cols-2 gap-2">
          {opposingLine.map(pid => {
            const name = initial.roster.find(r => r.player_id === pid)?.name ?? pid;
            return (
              <button
                key={pid}
                type="button"
                onClick={() => pickThrower(pid)}
                className="rounded-xl border-2 border-ink-900 bg-white px-3 py-2.5 font-sans text-[13px] font-bold text-ink-900 shadow-[0_2px_0_var(--color-ink-900)]"
              >
                {name}
              </button>
            );
          })}
        </div>
        <AdminButton variant="ghost" onClick={() => setPhase(cp.activePoint)}>Quay lại điểm</AdminButton>
      </div>
    );
  }

  if (phase.kind === 'ASSIST_PROMPT') {
    const ap = phase;
    const assisterTeam: 'green' | 'red' = ap.activePoint.lineGreen.includes(ap.assister) ? 'green' : 'red';
    const teammates = (assisterTeam === 'green' ? ap.activePoint.lineGreen : ap.activePoint.lineRed)
      .filter(p => p !== ap.assister);

    const pickScorer = (scorer: string) =>
      commitPoint(ap.activePoint, scorer, assisterTeam, ap.assister, false, null);

    const assisterName = initial.roster.find(r => r.player_id === ap.assister)?.name ?? ap.assister;
    return (
      <div className="flex flex-col gap-3 px-4 py-5">
        <ScoreHeader green={greenScore} red={redScore} />
        <div className="rounded-xl border-2 border-ink-900 bg-yellow-500 px-4 py-3 shadow-[0_2px_0_var(--color-ink-900)]">
          <span className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-900">ASSIST</span>
          <div className="font-display text-xl font-black italic">{assisterName} ({assisterTeam === 'green' ? 'TURTLE' : 'DRAGON'})</div>
        </div>
        <h3 className="font-sans text-[11px] font-extrabold uppercase tracking-wider text-ink-500">Ai ghi bàn?</h3>
        <div className="grid grid-cols-2 gap-2">
          {teammates.map(pid => {
            const name = initial.roster.find(r => r.player_id === pid)?.name ?? pid;
            return (
              <button
                key={pid}
                type="button"
                onClick={() => pickScorer(pid)}
                className="rounded-xl border-2 border-ink-900 bg-white px-3 py-2.5 font-sans text-[13px] font-bold text-ink-900 shadow-[0_2px_0_var(--color-ink-900)]"
              >
                {name}
              </button>
            );
          })}
        </div>
        <AdminButton variant="ghost" onClick={() => setPhase(ap.activePoint)}>Quay lại điểm</AdminButton>
      </div>
    );
  }

  if (phase.kind === 'BLOCK_PROMPT') {
    const bp = phase;
    const defenderTeam: 'green' | 'red' = bp.activePoint.lineGreen.includes(bp.defender) ? 'green' : 'red';
    const opposingLine = defenderTeam === 'green' ? bp.activePoint.lineRed : bp.activePoint.lineGreen;
    const defenderName = initial.roster.find(r => r.player_id === bp.defender)?.name ?? bp.defender;

    const pickThrower = (thrower: string) => {
      const t1 = applyTap(bp.activePoint.tallies, bp.defender, 'b', +1);
      const t2 = applyTap(t1, thrower, 'ta', +1);
      bumpRecent(bp.defender, 'b', +1);
      bumpRecent(thrower, 'ta', +1);
      setCooldown(bp.defender, 'b');
      setCooldown(thrower, 'ta');
      setPhase({
        ...bp.activePoint,
        tallies: t2,
        eventStack: [...bp.activePoint.eventStack, { type: 'stamp', stamps: [{ pid: bp.defender, key: 'b' }, { pid: thrower, key: 'ta' }] }],
      });
    };

    return (
      <div className="flex flex-col gap-3 px-4 py-5">
        <ScoreHeader green={greenScore} red={redScore} />
        <div className="rounded-xl border-2 border-ink-900 bg-yellow-500 px-4 py-3 shadow-[0_2px_0_var(--color-ink-900)]">
          <span className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-900">BLOCK</span>
          <div className="font-display text-xl font-black italic">{defenderName} ({defenderTeam === 'green' ? 'TURTLE' : 'DRAGON'})</div>
        </div>
        <h3 className="font-sans text-[11px] font-extrabold uppercase tracking-wider text-ink-500">Ai mất đĩa?</h3>
        <div className="grid grid-cols-2 gap-2">
          {opposingLine.map(pid => {
            const name = initial.roster.find(r => r.player_id === pid)?.name ?? pid;
            return (
              <button
                key={pid}
                type="button"
                onClick={() => pickThrower(pid)}
                className="rounded-xl border-2 border-ink-900 bg-white px-3 py-2.5 font-sans text-[13px] font-bold text-ink-900 shadow-[0_2px_0_var(--color-ink-900)]"
              >
                {name}
              </button>
            );
          })}
        </div>
        <AdminButton variant="ghost" onClick={() => setPhase(bp.activePoint)}>Quay lại điểm</AdminButton>
      </div>
    );
  }

  if (phase.kind === 'THROWAWAY_PROMPT') {
    const tp = phase;
    const throwerTeam: 'green' | 'red' = tp.activePoint.lineGreen.includes(tp.thrower) ? 'green' : 'red';
    const opposingLine = throwerTeam === 'green' ? tp.activePoint.lineRed : tp.activePoint.lineGreen;
    const throwerName = initial.roster.find(r => r.player_id === tp.thrower)?.name ?? tp.thrower;

    const pickDefender = (defender: string) => {
      const t1 = applyTap(tp.activePoint.tallies, tp.thrower, 'ta', +1);
      const t2 = applyTap(t1, defender, 'b', +1);
      bumpRecent(tp.thrower, 'ta', +1);
      bumpRecent(defender, 'b', +1);
      setCooldown(tp.thrower, 'ta');
      setCooldown(defender, 'b');
      setPhase({
        ...tp.activePoint,
        tallies: t2,
        eventStack: [...tp.activePoint.eventStack, { type: 'stamp', stamps: [{ pid: tp.thrower, key: 'ta' }, { pid: defender, key: 'b' }] }],
      });
    };
    const skip = () => {
      const t1 = applyTap(tp.activePoint.tallies, tp.thrower, 'ta', +1);
      bumpRecent(tp.thrower, 'ta', +1);
      setCooldown(tp.thrower, 'ta');
      setPhase({
        ...tp.activePoint,
        tallies: t1,
        eventStack: [...tp.activePoint.eventStack, { type: 'stamp', stamps: [{ pid: tp.thrower, key: 'ta' }] }],
      });
    };

    return (
      <div className="flex flex-col gap-3 px-4 py-5">
        <ScoreHeader green={greenScore} red={redScore} />
        <div className="rounded-xl border-2 border-ink-900 bg-yellow-500 px-4 py-3 shadow-[0_2px_0_var(--color-ink-900)]">
          <span className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-900">THROWAWAY</span>
          <div className="font-display text-xl font-black italic">{throwerName} ({throwerTeam === 'green' ? 'TURTLE' : 'DRAGON'})</div>
        </div>
        <h3 className="font-sans text-[11px] font-extrabold uppercase tracking-wider text-ink-500">Ai chặn được?</h3>
        <div className="grid grid-cols-2 gap-2">
          {opposingLine.map(pid => {
            const name = initial.roster.find(r => r.player_id === pid)?.name ?? pid;
            return (
              <button
                key={pid}
                type="button"
                onClick={() => pickDefender(pid)}
                className="rounded-xl border-2 border-ink-900 bg-white px-3 py-2.5 font-sans text-[13px] font-bold text-ink-900 shadow-[0_2px_0_var(--color-ink-900)]"
              >
                {name}
              </button>
            );
          })}
          <button
            type="button"
            onClick={skip}
            className="rounded-xl border-2 border-ink-900 bg-ink-100 px-3 py-2.5 font-sans text-[13px] font-bold text-ink-900 shadow-[0_2px_0_var(--color-ink-900)]"
          >
            Bỏ qua (không B)
          </button>
        </div>
        <AdminButton variant="ghost" onClick={() => setPhase(tp.activePoint)}>Quay lại điểm</AdminButton>
      </div>
    );
  }

  if (phase.kind === 'REVIEW_POINT') {
    const rp = phase;
    const committedPoint = points.find(p => p.point_number === rp.committedPointNumber);

    const displayTallies = applyStamps(rp.activePointSnapshot.tallies, rp.pairedStamps, +1);

    const scorerStamp = rp.pairedStamps.find(s => s.key === 'g');
    const assistStamp = rp.pairedStamps.find(s => s.key === 'a');
    const callahanThrowerStamp = rp.pairedStamps.find(s => s.key === 'ta');
    const isCallahan = rp.pairedStamps.some(s => s.key === 'c');

    const nameOf = (pid: string | undefined) =>
      pid ? (initial.roster.find(r => r.player_id === pid)?.name ?? pid) : null;

    const scorerName = nameOf(scorerStamp?.pid);
    const assistName = nameOf(assistStamp?.pid);
    const throwerName = nameOf(callahanThrowerStamp?.pid);

    const onUndo = () => {
      rp.pairedStamps.forEach(s => {
        bumpRecent(s.pid, s.key, -1);
        clearCooldown(s.pid, s.key);
      });
      const newPoints = points.filter(p => p.point_number !== rp.committedPointNumber);
      setPoints(newPoints);
      setGreenScore(newPoints.filter(p => p.scoring_team === 'green').length);
      setRedScore(newPoints.filter(p => p.scoring_team === 'red').length);
      void trackerDb().matchCache.update(initial.matchId, { points: newPoints });
      void enqueue({
        matchId: initial.matchId,
        op: { op: 'DELETE', target: 'last' },
        client_uuid: newClientUuid(),
      });
      void requestBackgroundSync(initial.matchId);
      void flushOutbox(initial.matchId);
      setPhase(rp.activePointSnapshot);
    };

    const onContinue = () => setPhase({ kind: 'IDLE' });

    return (
      <div className="flex flex-col gap-3 px-4 py-5">
        <ScoreHeader green={greenScore} red={redScore} />
        <div className="font-sans text-[11px] font-extrabold uppercase tracking-wider text-ink-500">
          Điểm {rp.committedPointNumber} · Vừa ghi
        </div>
        <div className="rounded-xl border-2 border-ink-900 bg-yellow-500 px-4 py-3 shadow-[0_2px_0_var(--color-ink-900)]">
          <span className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-900">
            {isCallahan ? 'CALLAHAN' : 'GOAL'}
          </span>
          <div className="font-display text-xl font-black italic">
            {scorerName} ({rp.scorerTeam === 'green' ? 'TURTLE' : 'DRAGON'})
          </div>
          {assistName && (
            <div className="font-sans text-[12px] font-bold text-ink-900">
              Hỗ trợ: {assistName}
            </div>
          )}
          {isCallahan && throwerName && (
            <div className="font-sans text-[12px] font-bold text-ink-900">
              TA: {throwerName}
            </div>
          )}
        </div>
        {committedPoint && (
          <>
            <PlayerRows
              team="green"
              line={LINE_CAP === Infinity ? committedPoint.participants_green : committedPoint.participants_green.slice(0, 5)}
              tallies={displayTallies}
              roster={initial.roster}
              onTap={() => {}}
              onSub={() => {}}
              recentBumps={recentBumps}
              interactive={false}
            />
            <PlayerRows
              team="red"
              line={LINE_CAP === Infinity ? committedPoint.participants_red : committedPoint.participants_red.slice(0, 5)}
              tallies={displayTallies}
              roster={initial.roster}
              onTap={() => {}}
              onSub={() => {}}
              recentBumps={recentBumps}
              interactive={false}
            />
          </>
        )}
        <div className="flex gap-2">
          <AdminButton fullWidth variant="danger" onClick={onUndo}>↶ Undo</AdminButton>
          <AdminButton fullWidth variant="primary" onClick={onContinue}>Tiếp tục</AdminButton>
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

function LineGrid({ team, pool, chosen, onTap }: { team: 'green' | 'red'; pool: RosterEntry[]; chosen: string[]; onTap: (pid: string) => void }) {
  const onClass = team === 'green'
    ? 'border-ink-900 bg-green-500 text-white shadow-[0_2px_0_var(--color-ink-900)]'
    : 'border-ink-900 bg-red-500 text-white shadow-[0_2px_0_var(--color-ink-900)]';
  return (
    <div className="grid grid-cols-2 gap-2">
      {pool.map(p => {
        const on = chosen.includes(p.player_id);
        return (
          <button
            key={p.player_id}
            type="button"
            onClick={() => onTap(p.player_id)}
            className={`rounded-xl border-2 px-3 py-2.5 font-sans text-[13px] font-bold tracking-tight no-underline ${on ? onClass : 'border-ink-200 bg-white text-ink-900'}`}
          >
            {p.name}
          </button>
        );
      })}
    </div>
  );
}

function PlayerRows({
  team, line, tallies, roster, onTap, onSub, recentBumps, interactive = true,
}: {
  team: 'green' | 'red';
  line: string[];
  tallies: Record<string, Tally>;
  roster: RosterEntry[];
  onTap: (pid: string, key: keyof Tally) => void;
  onSub: (pid: string) => void;
  recentBumps: Record<string, { delta: 1 | -1; nonce: number }>;
  interactive?: boolean;
}) {
  const KEYS: Array<{ k: keyof Tally; label: string }> = [
    { k: 'g',   label: 'G' },
    { k: 'a',   label: 'A' },
    { k: 'b',   label: 'B' },
    { k: 'ta',  label: 'TA' },
    { k: 'd',   label: 'Dr' },
    { k: 'stl', label: 'STL' },
  ];
  return (
    <div className="flex flex-col gap-1.5">
      <h4 className={`font-sans text-[10px] font-extrabold uppercase tracking-wider ${team === 'green' ? 'text-green-700' : 'text-red-500'}`}>
        {team === 'green' ? 'TURTLE' : 'DRAGON'}
      </h4>
      {line.map(pid => {
        const name = roster.find(r => r.player_id === pid)?.name ?? pid;
        const t = tallies[pid] ?? emptyTally();
        const nameBump = recentBumps[`${pid}:name`];
        const namePulseClass = nameBump
          ? (nameBump.delta === 1 ? 'huc-pulse-green' : 'huc-pulse-red')
          : '';
        return (
          <div key={pid} className="flex items-center gap-1 rounded-lg border border-ink-200 bg-white px-2 py-1.5">
            <button
              type="button"
              onClick={() => onSub(pid)}
              disabled={!interactive}
              className="rounded-md border border-ink-900 bg-white px-1.5 py-1 font-sans text-[10px] font-extrabold uppercase text-ink-700 disabled:opacity-60"
            >
              ↔
            </button>
            <span key={`name:${nameBump?.nonce ?? 0}`} className={`flex-1 truncate font-sans text-[12px] font-bold text-ink-900 rounded ${namePulseClass}`}>{name}</span>
            {KEYS.map(({ k, label }) => {
              const bump = recentBumps[`${pid}:${k}`];
              const pulseClass = bump
                ? (bump.delta === 1 ? 'huc-pulse-green' : 'huc-pulse-red')
                : '';
              return (
                <button
                  key={`${k}:${bump?.nonce ?? 0}`}
                  type="button"
                  onClick={() => onTap(pid, k)}
                  disabled={!interactive}
                  aria-disabled={!interactive}
                  className={`min-w-[34px] rounded-md border border-ink-900 bg-white px-1.5 py-1 font-sans text-[11px] font-extrabold text-ink-900 ${pulseClass} disabled:cursor-default`}
                >
                  {label}{t[k] > 0 ? ` ${t[k]}` : ''}
                </button>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

function FailedOutboxBanner({
  failed, retrying, onRetry,
}: { failed: OutboxRow[]; retrying: boolean; onRetry: () => void }) {
  const summarize = (row: OutboxRow) => {
    if (row.op.op === 'POST') return `Điểm ${row.op.payload.point_number}`;
    if (row.op.op === 'PATCH') return `Sửa điểm ${row.op.pointNumber}`;
    if (row.op.op === 'DELETE') return 'Xoá điểm cuối';
    return 'Kết thúc trận';
  };
  const parseError = (raw?: string): string => {
    if (!raw) return 'không rõ lý do';
    try {
      const parsed = JSON.parse(raw);
      return parsed.details ?? parsed.error ?? raw;
    } catch {
      return raw;
    }
  };
  return (
    <div className="rounded-xl border-2 border-red-500 bg-red-100 px-4 py-3 shadow-[0_2px_0_var(--color-ink-900)]">
      <div className="font-sans text-[11px] font-extrabold uppercase tracking-wider text-red-700">
        ⚠ {failed.length} thao tác CHƯA LƯU lên server
      </div>
      <ul className="mt-2 flex flex-col gap-1.5 font-sans text-[12px] font-semibold text-ink-900">
        {failed.map(row => (
          <li key={row.id} className="flex flex-col gap-0.5">
            <span className="font-bold">{summarize(row)}</span>
            <span className="font-normal text-red-700">{parseError(row.error)}</span>
          </li>
        ))}
      </ul>
      <div className="mt-3">
        <AdminButton fullWidth variant="danger" disabled={retrying} onClick={onRetry}>
          {retrying ? 'Đang gửi lại…' : 'Gửi lại'}
        </AdminButton>
      </div>
    </div>
  );
}

function History({ points, roster, onPopLast }: { points: CachedPoint[]; roster: RosterEntry[]; onPopLast: () => void }) {
  if (points.length === 0) return null;
  return (
    <div className="flex flex-col gap-2">
      <h3 className="font-sans text-[11px] font-extrabold uppercase tracking-wider text-ink-500">Lịch sử ({points.length})</h3>
      {points.slice().reverse().map(p => {
        const summary = derivePointSummary(p);
        const nameOf = (pid: string | null) => pid ? (roster.find(r => r.player_id === pid)?.name ?? pid) : null;
        const scorerName  = nameOf(summary.scorerPid);
        const assistName  = nameOf(summary.assisterPid);
        const throwerName = nameOf(summary.callahanThrowerPid);

        return (
          <div
            key={p.point_number}
            className="flex items-center gap-3 rounded-lg border border-ink-200 bg-white px-3 py-2 text-left"
          >
            <span className="font-sans text-[12px] font-bold text-ink-900 whitespace-nowrap">Điểm {p.point_number}</span>
            <div className="min-w-0 flex-1 truncate font-sans text-[11px] font-medium text-ink-500">
              {p.is_callahan ? <span className="mr-0.5">⚡</span> : null}
              {scorerName && (
                <>
                  <span className="font-extrabold text-ink-900">G:</span> {scorerName}
                </>
              )}
              {assistName && (
                <>
                  <span className="mx-1">-</span>
                  <span className="font-extrabold text-ink-900">A:</span> {assistName}
                </>
              )}
              {p.is_callahan === 1 && throwerName && (
                <>
                  <span className="mx-1">-</span>
                  <span className="font-extrabold text-ink-900">TA:</span> {throwerName}
                </>
              )}
            </div>
            <AdminChip variant={p.scoring_team === 'green' ? 'green' : 'red'}>
              {p.is_callahan ? 'CAL' : 'GOAL'} {p.scoring_team === 'green' ? 'TURTLE' : 'DRAGON'}
            </AdminChip>
          </div>
        );
      })}
      <AdminButton variant="ghost" onClick={onPopLast}>↶ Undo điểm cuối</AdminButton>
    </div>
  );
}

async function requestBackgroundSync(matchId: number) {
  try {
    const reg = await navigator.serviceWorker?.ready;
    // @ts-expect-error - sync is not in standard TS DOM lib
    await reg?.sync?.register(`huc-flush-${matchId}`);
  } catch {}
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
  void requestBackgroundSync(matchId);
  void flushOutbox(matchId);
}
