import { trackerDb, pointToServerPayload, type OutboxRow } from './db';

const BACKOFF_MS = [1000, 2000, 4000, 8000, 16000, 30000];

export async function enqueue(row: Omit<OutboxRow, 'id' | 'status' | 'attempts' | 'createdAt'>): Promise<void> {
  await trackerDb().outbox.add({
    ...row,
    status: 'pending',
    attempts: 0,
    createdAt: Date.now(),
  });
}

let currentFlush: Promise<void> | null = null;

export function flushOutbox(matchId: number): Promise<void> {
  if (currentFlush) return currentFlush;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return Promise.resolve();
  currentFlush = drain(matchId).finally(() => { currentFlush = null; });
  return currentFlush;
}

async function drain(matchId: number): Promise<void> {
  while (true) {
    const next = await trackerDb().outbox
      .where({ matchId, status: 'pending' })
      .first();
    if (!next) break;
    await trackerDb().outbox.update(next.id!, { status: 'inflight' });
    const response = await sendOp(matchId, next);
    if (response === 'done') {
      await trackerDb().outbox.delete(next.id!);
    } else if (response === 'retry') {
      await sleep(BACKOFF_MS[Math.min(next.attempts, BACKOFF_MS.length - 1)]);
      await trackerDb().outbox.update(next.id!, {
        status: 'pending',
        attempts: next.attempts + 1,
      });
    } else if (response === 'fatal') {
      await trackerDb().outbox.update(next.id!, { status: 'failed' });
      break;
    }
  }
}

export async function retryFailed(matchId: number): Promise<void> {
  const failed = await trackerDb().outbox
    .where({ matchId, status: 'failed' })
    .toArray();
  for (const row of failed) {
    await trackerDb().outbox.update(row.id!, {
      status: 'pending',
      attempts: 0,
      error: undefined,
    });
  }
  await flushOutbox(matchId);
}

async function sendOp(matchId: number, row: OutboxRow): Promise<'done' | 'retry' | 'fatal'> {
  try {
    switch (row.op.op) {
      case 'POST': {
        const res = await fetch(`/api/matches/${matchId}/points`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(pointToServerPayload(row.op.payload)),
        });
        if (res.ok) return 'done';
        if (res.status === 409) return 'done'; // duplicate; server already has it
        if (res.status === 422) {
          await trackerDb().outbox.update(row.id!, { error: await res.text() });
          return 'fatal';
        }
        return 'retry';
      }
      case 'PATCH': {
        const res = await fetch(`/api/matches/${matchId}/points/${row.op.pointNumber}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(pointToServerPayload(row.op.payload)),
        });
        if (res.ok) return 'done';
        if (res.status === 422) {
          await trackerDb().outbox.update(row.id!, { error: await res.text() });
          return 'fatal';
        }
        return 'retry';
      }
      case 'DELETE': {
        const res = await fetch(`/api/matches/${matchId}/points/last`, { method: 'DELETE' });
        if (res.ok) return 'done';
        if (res.status === 409) return 'done'; // nothing to delete; consider it done
        return 'retry';
      }
      case 'FINISH': {
        const res = await fetch(`/api/matches/${matchId}/finish`, { method: 'POST' });
        if (res.ok) return 'done';
        return 'retry';
      }
    }
  } catch {
    return 'retry';
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}
