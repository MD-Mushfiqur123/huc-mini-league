'use client';

import { useEffect, useState } from 'react';
import { trackerDb, newClientUuid, type CachedPoint, type OutboxRow } from '@/lib/idb/db';
import { enqueue, flushOutbox, retryFailed } from '@/lib/idb/outbox';
import { AdminButton, AdminChip } from '@/components/admin/AdminShell';
import { derivePointSummary } from '@/lib/tracker-summary';
import { applyTap, type Tally, type StampEvent } from '@/lib/tracker-stamps';
import ActivePoint from './ActivePoint';
import { payloadToStamps } from '@/lib/tracker-chain';
import { swapAtSlot, sortByName } from '@/lib/tracker-line-order';
import { TileGrid } from '@/components/tracker/TileGrid';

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

type ActivePointPhase = {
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
  | ActivePointPhase
  | {
      kind: 'REVIEW_POINT';
      committedPointNumber: number;
      scorerTeam: 'green' | 'red';
      activePointSnapshot: ActivePointPhase;
      pairedStamps: StampEvent[];
    };

export default function Tracker({ initial }: { initial: InitialProps }) {
  const [phase, setPhase] = useState<Phase>({ kind: 'IDLE' });
  const [points, setPoints] = useState<CachedPoint[]>(initial.points);
  const [greenScore, setGreenScore] = useState(initial.greenScore);
  const [redScore, setRedScore] = useState(initial.redScore);
  const [finishState, setFinishState] = useState<'idle' | 'pending' | 'done'>('idle');
  const [failedOps, setFailedOps] = useState<OutboxRow[]>([]);
  const [retrying, setRetrying] = useState(false);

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
      const greenSorted = sortByName(prev.green, initial.roster);
      const redSorted   = sortByName(prev.red,   initial.roster);
      return {
        kind: 'ACTIVE_POINT',
        lineGreen: greenSorted,
        lineRed: redSorted,
        participantsGreen: [...greenSorted],
        participantsRed:   [...redSorted],
        tallies: {},
        eventStack: [],
      };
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
    const nameOf = (pid: string) => initial.roster.find(r => r.player_id === pid)?.name ?? pid;
    const lastEvent = ap.eventStack[ap.eventStack.length - 1];
    const lastActionLabel = !lastEvent ? null
      : lastEvent.type === 'sub'
        ? (() => {
            const currentLine = lastEvent.team === 'green' ? ap.lineGreen : ap.lineRed;
            const outgoing = lastEvent.prevLine.find(p => !currentLine.includes(p)) ?? '';
            const incoming = currentLine.find(p => !lastEvent.prevLine.includes(p)) ?? '';
            return `Thay: ${nameOf(outgoing)} → ${nameOf(incoming)}`;
          })()
        : (() => {
            const labelOf = (s: { key: string }) =>
              ({ g: 'G', a: 'A', b: 'B', ta: 'TA', d: 'DR', stl: 'ST', c: 'C' } as Record<string, string>)[s.key] ?? s.key;
            return lastEvent.stamps.map(s => `${labelOf(s)}·${nameOf(s.pid)}`).join(' + ');
          })();
    return (
      <ActivePoint
        key={`pt-${points.length + 1}`}
        pointNumber={points.length + 1}
        greenScore={greenScore}
        redScore={redScore}
        lineGreen={ap.lineGreen}
        lineRed={ap.lineRed}
        participantsGreen={ap.participantsGreen}
        participantsRed={ap.participantsRed}
        tallies={ap.tallies}
        roster={initial.roster}
        onCommit={(payload) => {
          if (payload.kind !== 'goal' && payload.kind !== 'callahan') return;
          const pairedStamps = payloadToStamps(payload);
          const scorerTeam = payload.scorerTeam;
          const isCallahan = payload.kind === 'callahan';
          const withScore  = applyTap(ap.tallies, payload.scorer, 'g', +1);
          const withAssist = (payload.kind === 'goal' && payload.assist)
            ? applyTap(withScore, payload.assist, 'a', +1)
            : withScore;
          const withCal    = isCallahan
            ? applyTap(applyTap(withAssist, payload.scorer, 'c', +1), payload.thrower, 'ta', +1)
            : withAssist;

          const point: CachedPoint = {
            point_number: points.length + 1,
            scoring_team: scorerTeam,
            is_callahan: isCallahan ? 1 : 0,
            participants_green: ap.participantsGreen,
            participants_red:   ap.participantsRed,
            tallies: withCal,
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

          setPhase({
            kind: 'REVIEW_POINT',
            committedPointNumber: point.point_number,
            scorerTeam,
            activePointSnapshot: ap,
            pairedStamps,
          });
        }}
        onStampOnly={(payload) => {
          const stamps = payloadToStamps(payload);
          setPhase(prev => {
            if (prev.kind !== 'ACTIVE_POINT') return prev;
            const nextTallies = stamps.reduce((acc, s) => applyTap(acc, s.pid, s.key, +1), prev.tallies);
            const nextStack: TallyEvent[] = [...prev.eventStack, { type: 'stamp', stamps }];
            return { ...prev, tallies: nextTallies, eventStack: nextStack };
          });
        }}
        onSub={(team, outgoing, incoming) => {
          setPhase(prev => {
            if (prev.kind !== 'ACTIVE_POINT') return prev;
            const subEvent: TallyEvent = {
              type: 'sub',
              team,
              prevLine: team === 'green' ? prev.lineGreen : prev.lineRed,
              prevParticipants: team === 'green' ? prev.participantsGreen : prev.participantsRed,
            };
            if (team === 'green') {
              const nextLine = swapAtSlot(prev.lineGreen, outgoing, incoming);
              const nextParts = prev.participantsGreen.includes(incoming) ? prev.participantsGreen : [...prev.participantsGreen, incoming];
              return { ...prev, lineGreen: nextLine, participantsGreen: nextParts, eventStack: [...prev.eventStack, subEvent] };
            }
            const nextLine = swapAtSlot(prev.lineRed, outgoing, incoming);
            const nextParts = prev.participantsRed.includes(incoming) ? prev.participantsRed : [...prev.participantsRed, incoming];
            return { ...prev, lineRed: nextLine, participantsRed: nextParts, eventStack: [...prev.eventStack, subEvent] };
          });
        }}
        eventStack={ap.eventStack}
        lastActionLabel={lastActionLabel}
        onUndoLast={() => {
          setPhase(prev => {
            if (prev.kind !== 'ACTIVE_POINT') return prev;
            if (prev.eventStack.length === 0) return prev;
            const top = prev.eventStack[prev.eventStack.length - 1];
            if (top.type === 'stamp') {
              const nextTallies = top.stamps.reduce((acc, s) => applyTap(acc, s.pid, s.key, -1), prev.tallies);
              return { ...prev, tallies: nextTallies, eventStack: prev.eventStack.slice(0, -1) };
            }
            if (top.team === 'green') {
              return { ...prev, lineGreen: top.prevLine, participantsGreen: top.prevParticipants, eventStack: prev.eventStack.slice(0, -1) };
            }
            return { ...prev, lineRed: top.prevLine, participantsRed: top.prevParticipants, eventStack: prev.eventStack.slice(0, -1) };
          });
        }}
      />
    );
  }

  if (phase.kind === 'REVIEW_POINT') {
    const rp = phase;
    const committedPoint = points.find(p => p.point_number === rp.committedPointNumber);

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
            <div>
              <h4 className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-green-700 mb-1">TURTLE</h4>
              <TileGrid
                team="green"
                line={committedPoint.participants_green}
                roster={initial.roster.filter(r => r.team === 'green')}
                selected={null}
                dim={false}
                subbedIn={new Set()}
                showSkip={false}
                onTap={() => {}}
                onLongPress={() => {}}
              />
            </div>
            <div>
              <h4 className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-red-500 mb-1">DRAGON</h4>
              <TileGrid
                team="red"
                line={committedPoint.participants_red}
                roster={initial.roster.filter(r => r.team === 'red')}
                selected={null}
                dim={false}
                subbedIn={new Set()}
                showSkip={false}
                onTap={() => {}}
                onLongPress={() => {}}
              />
            </div>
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
