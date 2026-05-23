# Temporarily lift 5-a-side line cap (design)

Date: 2026-05-23
Scope: live tracker only
Reversion: env var unset + rebuild + DB wipe

## Problem

Practical testing this weekend needs admin to field more than 5 players per side per point. Today the tracker hard-codes `5` at the line-select stage, blocking any 6th selection and refusing to advance to ACTIVE_POINT until both teams have exactly 5. Roster picker (`RosterEditor`) and roster API are already unbounded; only per-point line in `Tracker.tsx` enforces the cap.

After the testing weekend the cap returns to 5.

## Goals

- Admin can field arbitrary-size lines (e.g. 6v6, 7v7, asymmetric 5v6) while flag is on.
- Reverting to 5v5 requires only env unset + rebuild — no code revert.
- Zero changes to DB schema, scoring, leaderboard, public UI.
- Existing 5v5 build path (flag unset) identical to current behaviour.

## Non-goals

- No new admin UI toggle.
- No persistence of line-cap setting in DB.
- No season-level or per-match override.
- No long-term support for non-5v5 league configuration.
- No test-data quarantine (DB wiped after testing).

## Mechanism

Single build-time env var:

```
NEXT_PUBLIC_LIFT_LINE_CAP   # unset/empty → cap=5, "1" → uncapped
```

`NEXT_PUBLIC_` prefix is required because `Tracker.tsx` is a client component; Next inlines `NEXT_PUBLIC_*` into the client bundle at build time. A non-prefixed var would be `undefined` in the browser.

Single module-scope constant in `app/admin/tran-dau/[matchId]/track/Tracker.tsx`:

```ts
const LINE_CAP = process.env.NEXT_PUBLIC_LIFT_LINE_CAP === '1' ? Infinity : 5;
```

`Infinity` is used as the sentinel because most cap comparisons (`arr.length < LINE_CAP`) work naturally; the few that don't are handled explicitly (see Edit sites).

`.env.example` gains one commented-out line for discoverability:

```
# NEXT_PUBLIC_LIFT_LINE_CAP=1   # temp: lift 5-a-side cap for testing
```

## Edit sites

All four sites live in `app/admin/tran-dau/[matchId]/track/Tracker.tsx`.

### 1. Line-select toggle (L166)

Before:

```ts
const next = arr.includes(pid) ? arr.filter(x => x !== pid) : (arr.length < 5 ? [...arr, pid] : arr);
```

After:

```ts
const next = arr.includes(pid) ? arr.filter(x => x !== pid) : (arr.length < LINE_CAP ? [...arr, pid] : arr);
```

When `LINE_CAP=Infinity`, every tap appends — no cap reached.

### 2. takeField gate (L173)

Before:

```ts
if (prev.kind !== 'LINE_SELECT' || prev.green.length !== 5 || prev.red.length !== 5) return prev;
```

After:

```ts
const ready = LINE_CAP === Infinity
  ? prev.green.length > 0 && prev.red.length > 0
  : prev.green.length === LINE_CAP && prev.red.length === LINE_CAP;
if (prev.kind !== 'LINE_SELECT' || !ready) return prev;
```

The strict `=== 5` cannot be used with `Infinity` (would never fire). The uncapped path explicitly requires `> 0` on each team so takeField cannot proceed with an empty side.

### 3. Button label (L376)

Before:

```ts
Vào sân ({phase.green.length}/5 · {phase.red.length}/5)
```

After:

```ts
{LINE_CAP === Infinity
  ? `Vào sân (${phase.green.length} · ${phase.red.length})`
  : `Vào sân (${phase.green.length}/5 · ${phase.red.length}/5)`}
```

When uncapped, drop the `/5` denominator — counter only.

### 4. Committed-point review slice (L817, L827)

Before:

```ts
line={committedPoint.participants_green.slice(0, 5)}
// ...
line={committedPoint.participants_red.slice(0, 5)}
```

After:

```ts
line={LINE_CAP === Infinity ? committedPoint.participants_green : committedPoint.participants_green.slice(0, 5)}
// ...
line={LINE_CAP === Infinity ? committedPoint.participants_red : committedPoint.participants_red.slice(0, 5)}
```

REVIEW_POINT renders whoever participated in the just-committed point. Slice-to-5 was correct when the data invariant guaranteed exactly 5 per side; uncapped, render all participants.

## Non-changes (intentional)

- **DB schema**: `player_match`, `point_events`, `matches`, `matchdays`, `seasons` — none.
- **`lib/db.ts` / `lib/seed.ts` / `lib/scoring.ts` / `lib/mvp.ts` / `lib/tiebreakers.ts`**: none. Per-player aggregates make line size invisible to scoring.
- **`components/MatchOverview.tsx`, `components/Leaderboard.tsx`, `components/PlayerProfile.tsx`**: none. Renders whatever roster + stats exist.
- **`app/admin/lich-tran/[matchdayId]/sua/RosterEditor.tsx`** + `POST /api/matches/[id]/roster`: already uncapped.
- **`lib/idb/*` + outbox + `client_uuid`**: line-size-agnostic.
- **`public/tracker-sw.js`** + `components/RegisterTrackerSW.tsx`: none.
- **Vitest tests**: existing tests assume default cap=5 → all pass with flag unset. No new tests added (temporary scope).

## Risks

- **Build-time only**: `NEXT_PUBLIC_*` is baked into the client bundle. Toggle requires rebuild + restart, not just env reload. Acceptable — flag is set once for the weekend.
- **Leaderboard PD/PP skew during test window**: 6v6+ inflates per-player stats relative to 5v5. Accepted — DB wipe via `npm run seed:e2e` after testing.
- **Tracker layout**: `PlayerRows` is a vertical list; arbitrarily many rows render fine without grid breakage. Sub picker computes bench as roster − current line; unaffected.
- **Cooldown lock**: 5s window keyed by `${pid}:${statKey}`. Line size has no bearing.
- **Asymmetric lines (e.g. 5v7)**: allowed — uncapped gate only requires `>0` per side. Intentional for testing flexibility.

## Revert procedure

1. Remove `NEXT_PUBLIC_LIFT_LINE_CAP=1` from `.env.local` (or unset in deployment env).
2. `npm run build && npm start` (rebuild required for env-inlined client constants).
3. `npm run seed:e2e` to wipe + reseed clean 5v5 season.

After revert, `LINE_CAP=5` resumes; all four sites behave as they did pre-change.

## Out of scope

- Permanent multi-format support (would need season `line_size` column + per-match overrides + UI).
- Test-match quarantine (would need `is_test` flag on matches + leaderboard filter).
- Live admin toggle without rebuild (would need server-derived flag + props passed to tracker).
