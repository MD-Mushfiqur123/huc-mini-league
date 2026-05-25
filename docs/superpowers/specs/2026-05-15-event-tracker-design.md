# Live Event Tracker — Design

> Captured: 2026-05-15.
> Scope: Season 1.
> Replaces: CSV upload at `/admin/ket-qua` (will be deleted).
> Companion: `docs/superpowers/plans/auto-draft.md` (auto-draft, parked).

## Goal

Replace the CSV-upload result-entry flow with a phone-first, offline-capable, admin-gated live tracker. A single stat-keeper records one match in real time: pick line → tap events → goal ends point → repeat. Aggregates land in `player_match`; the leaderboard updates the moment a point commits.

UltiAnalytics is the vocabulary reference (G / A / B / TA / D / STL, plus Callahan). The tracker is not UltiAnalytics-compatible at the wire level — single-device dual-team tracking is the explicit requirement, which UA doesn't support.

## Non-goals (Season 1)

- Auto-draft roster generation (parked → `docs/superpowers/plans/auto-draft.md`).
- Per-event timeline / possession chains / per-pass records.
- Attendance / RSVP model.
- Gender quota enforcement.
- Multi-device concurrent stat-keeping.
- CSV import or UltiAnalytics interop.
- Pull tracking.
- Non-admin stat-keeper login.
- Realtime push to viewers during match.
- Per-line analytics, on/off-court ratings, replay animation.

## Architecture

```
Stat-keeper phone (PWA, admin-gated)
  ├─ /admin/tran-dau/[matchId]/track
  ├─ IndexedDB (Dexie)
  │    ├─ store: matchCache (roster + committed points cache)
  │    ├─ store: outbox     (pending writes, FIFO per match)
  │    └─ store: serviceMeta
  └─ Service worker: background sync → POST when online

Server (Next.js route handlers, SQLite via better-sqlite3)
  ├─ POST   /api/matches/[id]/points         → append next point
  ├─ PATCH  /api/matches/[id]/points/[n]     → edit existing point
  ├─ DELETE /api/matches/[id]/points/last    → pop last point
  ├─ GET    /api/matches/[id]/points         → list for resync/edit
  └─ POST   /api/matches/[id]/finish         → mark completed (hookable seam)

DB
  ├─ point_events   (new, source of truth)
  └─ player_match   (derived aggregates, recomputed on every point write)
```

Source of truth: `point_events`. `player_match` is a derived projection, fully rewritten by `recomputeMatch()` after every append / edit / pop. Existing `getSeasonLeaderboard`, `getPlayerMatchLog`, MVP derivation, and the public match/profile pages all keep reading `player_match` — no caller-side changes.

## Data model

### `point_events` (new)

```sql
CREATE TABLE point_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  match_id INTEGER NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  point_number INTEGER NOT NULL,
  scoring_team TEXT NOT NULL CHECK(scoring_team IN ('green','red')),
  is_callahan INTEGER NOT NULL DEFAULT 0 CHECK(is_callahan IN (0,1)),
  participants_green_json TEXT NOT NULL,   -- JSON array of player_id, length >= 5
  participants_red_json   TEXT NOT NULL,   -- JSON array of player_id, length >= 5
  tallies_json TEXT NOT NULL,              -- { player_id: { g, a, b, ta, d, stl, c } }
  client_uuid TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(match_id, point_number)
);
CREATE INDEX idx_point_events_match ON point_events(match_id, point_number);
```

Key invariants:

- `client_uuid` is generated on the device once per logical write and stays stable across retries. Duplicate POSTs resolve to a single row.
- `participants_*_json` contains every player who was on the field at any moment during the point. Common = 5, sub = 6, double sub = 7. All participants earn PP+1.
- `tallies_json` is keyed by `player_id`. Only participants appear. Each key holds `{ g, a, b, ta, d, stl, c }` with non-negative integers.
- Exactly one player has `g >= 1` (the scorer). The scorer's team determines `scoring_team`. Server validates.
- `is_callahan = 1` requires `a == 0` for every player in `tallies_json` (a Callahan is a defensive goal — there's no teammate assist).

### `player_match` (additive change)

```sql
ALTER TABLE player_match ADD COLUMN c INTEGER NOT NULL DEFAULT 0;
```

Recompute logic (single transaction):

```
recomputeMatch(matchId):
  match = SELECT * FROM matches WHERE id = matchId
  if match.has_point_log = 0: return                    -- legacy match, leave aggregates alone

  events = SELECT * FROM point_events WHERE match_id = matchId
  DELETE FROM player_match WHERE match_id = matchId

  per-player aggregate = {}
  for e in events:
    for pid in (participants_green ∪ participants_red):
      aggregate[pid].pp += 1
      aggregate[pid].team = (pid ∈ participants_green ? 'green' : 'red')
    for (pid, t) in tallies:
      aggregate[pid].g += t.g
      aggregate[pid].a += t.a
      aggregate[pid].b += t.b
      aggregate[pid].ta += t.ta
      aggregate[pid].d += t.d
      aggregate[pid].stl += t.stl
      aggregate[pid].c += t.c

  INSERT aggregate rows into player_match

  green_score = COUNT(events WHERE scoring_team='green')
  red_score   = COUNT(events WHERE scoring_team='red')
  UPDATE matches SET green_score, red_score WHERE id = matchId
```

Callahan does **not** double the team score. It's worth +1 to the team like any goal. The Callahan bonus lives in the player formula (see Scoring).

### `matches` (additive change)

```sql
ALTER TABLE matches ADD COLUMN has_point_log INTEGER NOT NULL DEFAULT 0;
```

- `has_point_log = 0`: legacy match. Aggregates hand-entered via the (now-deleted) CSV form. `recomputeMatch` is a no-op.
- `has_point_log = 1`: tracker-recorded. Aggregates are fully derived from `point_events`; any direct write to `player_match` is wrong.
- Flips from 0 → 1 on the first successful `POST /points` for that match. Never flips back.

## Scoring

`lib/scoring.ts`:

```ts
export type StatRow = {
  g: number; a: number; b: number; ta: number; d: number; stl: number;
  c: number;        // NEW
  pd: number;
};

export function computeScore(s: StatRow): number {
  return s.pd / 2 + s.g + s.a + s.b - (s.ta + s.d) / 2 - s.stl + 2 * s.c;
}

export const SCORE_FORMULA = '(PD ÷ 2) + G + A + B − (TA + D) ÷ 2 − STL + 2C';
```

Net contribution of a Callahan to the scoring player: `G(1) + 2 × C(2) = +3` to their personal score. Net contribution to team score: +1 (one goal).

`lib/leaderboard.ts` adds `c` to `LeaderboardEntry` and the SELECT in `getSeasonLeaderboard` adds `COALESCE(SUM(pm.c), 0) AS c`. Sort tiebreak chain unchanged.

`lib/mvp.ts` uses the same formula via `computeScore` (or its inline equivalent — verify on implementation).

## API surface

### `POST /api/matches/[id]/points`

Append the next point.

```ts
// Request
{
  client_uuid: string,                  // UUID v4 generated client-side
  scoring_team: 'green' | 'red',
  is_callahan: boolean,
  participants_green: string[],         // >= 5 player_ids
  participants_red: string[],           // >= 5 player_ids
  tallies: {
    [player_id: string]: {
      g: number, a: number, b: number,
      ta: number, d: number, stl: number, c: number
    }
  }
}

// Response 200
{ ok: true, point_number: number }

// Response 409 (duplicate client_uuid)
{ error: 'duplicate', existing_point_number: number }

// Response 422 (validation)
{ error: 'validation', details: string }
```

Server steps (single transaction):
1. Validate: roster membership (all participants are on this match's roster, on the matching team); exactly one player has `g >= 1` and that player's `g == 1`; `scoring_team` matches the G scorer's team; `is_callahan == 1` implies `a == 0` for every player; all tallies are non-negative integers; `participants_green.length >= 5` and `participants_red.length >= 5`; every key in `tallies_json` is in the union of participants.
2. Resolve `point_number` = `MAX(point_number) + 1` for this match (or 1 if none).
3. Insert `point_events` row.
4. Set `matches.has_point_log = 1` if not already.
5. `recomputeMatch(matchId)`.

### `PATCH /api/matches/[id]/points/[pointNumber]`

Edit any committed point. Same body as POST minus `client_uuid`. Recompute runs after. `point_number` is not editable.

### `DELETE /api/matches/[id]/points/last`

Pop the last point only (highest `point_number` for this match). No-op for non-last is impossible — there is no `[n]` variant of DELETE. Returns 409 if no points exist.

Server steps: DELETE WHERE `point_number = MAX(point_number)` for match, then `recomputeMatch`.

### `GET /api/matches/[id]/points`

Returns all points for the match, ordered by `point_number`. Used by the client on app open or after a 422 to fully re-sync local state.

### `POST /api/matches/[id]/finish`

Marks `matches.status = 'completed'`. Idempotent. **This is the explicit seam for the future auto-draft hook** — implementation must call `recomputeLeaderboard()` (or equivalent) inside the same transaction so any subscribed hook reads fresh ranks.

## Client (PWA tracker UI)

Route: `/admin/tran-dau/[matchId]/track`. Admin-gated via existing `requireAdmin()` (server-side guard on the page).

### State machine

```
IDLE              (no point in progress, history visible)
  ↓ "Bắt đầu điểm" (Start point)
LINE_SELECT       (pick 5 green + 5 red from roster pool)
  ↓ both lines = 5 → "Vào sân"
ACTIVE_POINT      (10 names visible, taps record local tallies)
  ↓ G tapped
GOAL_PROMPT       (prompt for assister, or Callahan flag, or skip)
  ↓ confirm
IDLE              (point committed → outbox → server)
```

### Active-point UI

Mobile single column, large tap targets.

```
┌──────────────────────────────────────┐
│  Vòng 3 · Trận 1   TURTLE 7-5 DRAGON │
├──────────────────────────────────────┤
│  Điểm 13 · Đang diễn                  │
├──────────────────────────────────────┤
│  TURTLE                              │
│  ⬤ Quang   [sub] [G][A][B][TA][D][STL]│
│  ⬤ Linh    [sub]  …                   │
│  …                                    │
│  DRAGON                              │
│  ⬤ …                                  │
├──────────────────────────────────────┤
│  [Hoàn tác lần cuối]  [Lịch sử điểm]  │
└──────────────────────────────────────┘
```

- Each event-button row owns a per-player counter (running tally for this point).
- Sub affordance: tap → pick replacement from bench (roster minus current 5). Subbed-out player stays in `participants` list; new player added; from that moment only the new player can be tapped.
- "Hoàn tác lần cuối" (in ACTIVE_POINT): undoes the most recent local tap (LIFO event stack).
- Top-level Undo (in IDLE): `DELETE /points/last`.

### Goal-prompt UI

After G tap:

```
┌────────────────────────────┐
│  G: Quang (TURTLE)          │
│  Ai chuyền cuối?            │
│  [Linh] [Hùng] [Mai] ...    │  ← teammates of scorer
│  [Bỏ qua]   [⚡ Callahan]   │
└────────────────────────────┘
```

- Tap a teammate → A=1 for them.
- Tap "Bỏ qua" → no assist (rare regular case).
- Tap "Callahan" → sets `is_callahan = 1`, clears any assist, scoring_team = scorer's team (a defender on Team X scoring in their own endzone earns Team X +1).

### History sheet

List `Điểm 1 … Điểm N` with running score after each. Tap any past point → reopens the editor (PATCH path). No per-row delete affordance.

## Offline / sync

### IndexedDB schema (Dexie)

```ts
db.version(1).stores({
  matchCache:  'matchId',                  // { matchId, roster, points: PointEvent[], lastSyncedAt }
  outbox:      '++id, matchId, status',    // { id, matchId, op, payload, client_uuid, status, attempts }
  serviceMeta: 'key',                      // { key, value }
});
```

```ts
type OutboxOp =
  | { op: 'POST',   payload: PointEventPayload }
  | { op: 'PATCH',  pointNumber: number, payload: PointEventPayload }
  | { op: 'DELETE', target: 'last' }
  | { op: 'FINISH' };

type OutboxEntry = {
  id: number;
  matchId: number;
  op: OutboxOp;
  client_uuid: string;
  status: 'pending' | 'inflight' | 'failed';
  attempts: number;
  error?: string;
};
```

### Sync loop

Triggers: app open, `online` event, after every local write, periodic (30s).

```
while outbox has 'pending' entries for matchId, in id order:
  e = next entry
  mark inflight
  send op to server
    on 200 → drop entry; update matchCache from response; advance
    on 409 (duplicate client_uuid) → server already has it → drop entry
    on 422 (validation) → mark failed; surface to user; halt sync for this match;
                          offer full re-fetch via GET /points
    on network / 5xx → mark pending; backoff (1s, 2s, 4s, … cap 30s); retry
```

Ordering invariant: per-match outbox is strictly FIFO. POST(n+1) cannot ship before POST(n) is confirmed — protects monotonic `point_number`.

### Service worker

- Cache static shell for `/admin/tran-dau/[id]/track`, JS bundle, roster JSON.
- Background sync API to flush the outbox when online; foreground fallback on visibility change.

### Single-device assumption

Season 1 explicitly assumes one stat-keeper, one device per match. No multi-device merging. The `serviceMeta.sync-running` flag (with stale-cleanup after 1 minute) prevents accidental double-flush from the same device across tab reopens.

## Stat semantics (UA-derived reference)

| Stat | Tap target | Recorded when | Effect |
|---|---|---|---|
| **G** (regular) | Receiver | Catches scoring throw in endzone | Ends point. Score +1 scoring team. Prompts assist. |
| **G** (Callahan) | Defender | Defender catches an opponent throw in own endzone | Ends point. Score +1 scoring team (defender's team). No assist. `is_callahan=1`. Player gets G+1 and C+1. |
| **A** | Passer | Last completed throw before G | +1 only. Skipped on Callahan. |
| **B** | Defender | Knocks down / lays out on opponent throw | +1 only. No point end. Possession not modeled. |
| **TA** | Thrower | Bad throw goes uncaught (out, hammer to nobody, etc.) | +1 only. |
| **D** | Receiver | Catchable disc dropped (including in endzone — point continues) | +1 only. |
| **STL** | Thrower | Stalled out at 10 | +1 only. |
| **PP** | — | Derived | +1 per participant per committed point. |

Possession state is **not modeled**. The stat-keeper taps freely; conventions are honor-system.

Pull events are not tracked.

## Migration & cleanup

### Delete

- `app/admin/ket-qua/page.tsx`
- `app/admin/ket-qua/UploadForm.tsx`
- `app/api/upload/parse/route.ts`
- `app/api/upload/save/route.ts`
- `saveMatchResults` from `lib/db.ts`
- Any admin nav link pointing at "Ghi kết quả"

### Add

- `lib/db.ts`: `point_events` table create + `player_match.c` + `matches.has_point_log` columns (idempotent via PRAGMA `table_info` checks).
- `lib/points.ts`: `appendPoint`, `editPoint`, `popLastPoint`, `recomputeMatch`, `listPoints`. Single transaction per write.
- `lib/scoring.ts`: `+2C` term, updated `SCORE_FORMULA`.
- `lib/leaderboard.ts`: `c` field on `LeaderboardEntry`, updated SELECT.
- `lib/mvp.ts`: include C in derivation.
- `app/api/matches/[id]/points/route.ts` (GET, POST).
- `app/api/matches/[id]/points/[n]/route.ts` (PATCH).
- `app/api/matches/[id]/points/last/route.ts` (DELETE).
- `app/api/matches/[id]/finish/route.ts` (POST — seam for auto-draft).
- `app/admin/tran-dau/[matchId]/track/` (page + components).
- `lib/idb/` (Dexie schema, outbox + sync loop).
- Service worker registration (additive on top of PWA spec in `2026-05-15-pwa-responsive-design.md`).

### Backfill behavior

Legacy matches keep `has_point_log = 0` and their hand-entered aggregates. The tracker only ever flips the flag to 1, which gates `recomputeMatch` from clobbering history.

## Auto-draft seams (preserved, not implemented)

This spec deliberately reserves three extension points so the parked auto-draft (see `docs/superpowers/plans/auto-draft.md`) can land later without rework:

1. **`POST /api/matches/[id]/finish` is a real, single endpoint.** Future auto-draft subscribes here.
2. **Leaderboard recompute runs inside the finish transaction.** A hooked auto-draft reads fresh ranks.
3. **`/admin/dia-thu` stays editable** — auto-draft will write a roster; admin must be able to revise.

## Testing

### Unit (Vitest)

- `lib/__tests__/scoring.test.ts` (extend): `+2C` term, Callahan combined contribution, formula string contains `2C`.
- `lib/__tests__/points.test.ts` (new): append / edit / pop semantics; sub participant tracking; Callahan flag; idempotent `client_uuid`; validation rejections (short line, unknown player, multi-G, mismatched scoring_team, A-on-Callahan); legacy match no-op recompute; first-write flag flip.
- `lib/__tests__/leaderboard.test.ts` (extend): `c` flows through SELECT and into entry shape; sort stable across C ties.
- `lib/__tests__/mvp.test.ts` (extend): MVP respects updated formula.

### Integration (in-memory better-sqlite3)

- Full match: 5 POSTs → GET → finish → score and status correct.
- Append, undo via `DELETE /points/last`, append → monotonic point_number, aggregates correct.
- Edit middle point → aggregates reflect edit.
- DELETE /last with no points → 409.

### Client (manual; optional Playwright smoke)

- Tracker loads, picks line, taps events, commits point, score updates.
- Sub mid-point: both subbed-in and subbed-out appear in committed participants.
- Goal-prompt: regular + Callahan paths.
- Offline kill → 3 commits → restore network → outbox drains.
- Reload mid-match → restore roster + committed points + outbox.

Out of test scope for S1: multi-device races, service-worker upgrade paths, perf benchmarking.
