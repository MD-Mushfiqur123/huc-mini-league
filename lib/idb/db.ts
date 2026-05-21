import Dexie, { type Table } from 'dexie';
import type { PointTally } from '@/lib/db';

export type CachedPoint = {
  point_number: number;
  scoring_team: 'green' | 'red';
  is_callahan: 0 | 1;
  participants_green: string[];
  participants_red: string[];
  tallies: Record<string, PointTally>;
  client_uuid: string;
};

export type MatchCacheRow = {
  matchId: number;
  greenScore: number;
  redScore: number;
  roster: Array<{ player_id: string; name: string; team: 'green' | 'red' }>;
  points: CachedPoint[];
  lastSyncedAt: number;
};

export type OutboxOp =
  | { op: 'POST';   payload: CachedPoint }
  | { op: 'PATCH';  pointNumber: number; payload: CachedPoint }
  | { op: 'DELETE'; target: 'last' }
  | { op: 'FINISH' };

export type OutboxRow = {
  id?: number;
  matchId: number;
  op: OutboxOp;
  client_uuid: string;
  status: 'pending' | 'inflight' | 'failed';
  attempts: number;
  error?: string;
  createdAt: number;
};

class TrackerDb extends Dexie {
  matchCache!: Table<MatchCacheRow, number>;
  outbox!: Table<OutboxRow, number>;
  serviceMeta!: Table<{ key: string; value: unknown }, string>;

  constructor() {
    super('huc-tracker');
    this.version(1).stores({
      matchCache:  'matchId',
      outbox:      '++id, matchId, status, createdAt',
      serviceMeta: 'key',
    });
    this.version(2).stores({
      outbox: '++id, matchId, status, createdAt, [matchId+status]',
    });
  }
}

let _db: TrackerDb | null = null;
export function trackerDb(): TrackerDb {
  if (!_db) _db = new TrackerDb();
  return _db;
}

export function newClientUuid(): string {
  return crypto.randomUUID();
}

export function pointToServerPayload(p: CachedPoint) {
  return {
    scoring_team: p.scoring_team,
    is_callahan: p.is_callahan,
    participants_green: p.participants_green,
    participants_red: p.participants_red,
    tallies: p.tallies,
    client_uuid: p.client_uuid,
  };
}
