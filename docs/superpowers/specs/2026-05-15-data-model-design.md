# HUC Mini League — Data Model Design

**Date:** 2026-05-15
**Status:** Approved (pending user review)

## Context

HUC Mini League is a Hanoi Ultimate Club 5v5 hat-format Ultimate Frisbee league. Teams reshuffle every game. Two games typically run per weekly session (50 min each, time-capped, ties possible).

The existing schema (`lib/db.ts`) rolls stats up to matchday level with a single team assignment per player per matchday. This is incompatible with the hat reshuffle rule (player team must vary between games of the same session).

This design replaces the existing schema with a per-match shape.

## Entities

```
seasons        (id, number, started_at, ended_at, is_active, total_rounds,
                king_player_id, queen_player_id)
players        (id, name, gender, role, number)
matchdays      (id, season_id, round_number, date, time, venue, notes, status)
matches        (id, matchday_id, match_number, green_score, red_score, status)
player_match   (id, match_id, player_id, team, g, a, b, ta, d, stl, pp)
```

### `seasons`

| col | type | notes |
|---|---|---|
| id | INTEGER PK | |
| number | INTEGER UNIQUE | display label (Season 1, 2, …) |
| started_at | TEXT | ISO date, set on creation |
| ended_at | TEXT NULL | set on archive |
| is_active | INTEGER | only one row may have `is_active=1` |
| total_rounds | INTEGER | planned matchday count |
| king_player_id | TEXT NULL FK → players(id) | snapshot at archive |
| queen_player_id | TEXT NULL FK → players(id) | snapshot at archive |

### `players`

| col | type | notes |
|---|---|---|
| id | TEXT PK | slug from name |
| name | TEXT | |
| gender | TEXT | `'male'` \| `'female'` only |
| role | TEXT | `'HANDLER'` \| `'CUTTER'` (preserved from existing) |
| number | INTEGER NULL | jersey number, optional |

No `status` column (dropped per user direction).

### `matchdays`

Calendar session containing N matches (typically 2).

| col | type | notes |
|---|---|---|
| id | INTEGER PK | |
| season_id | INTEGER FK | |
| round_number | INTEGER | sequence within season |
| date | TEXT | display only, ISO format |
| time | TEXT | display only, HH:MM |
| venue | TEXT | display only |
| notes | TEXT NULL | |
| status | TEXT | `'upcoming'` \| `'completed'` \| `'postponed'` \| `'cancelled'` |

### `matches`

First-class child of matchday. Holds team scores. MVP is derived on read, not stored.

| col | type | notes |
|---|---|---|
| id | INTEGER PK | |
| matchday_id | INTEGER FK | |
| match_number | INTEGER | 1, 2, … within matchday |
| green_score | INTEGER NULL | filled on completion |
| red_score | INTEGER NULL | filled on completion |
| status | TEXT | `'upcoming'` \| `'completed'` \| `'cancelled'` |

Unique constraint: `(matchday_id, match_number)`.

### `player_match`

Roster row + stat row. One per player per match. Created when admin assigns player to team for a match (pre-game). Stats start at 0 and are updated post-game.

| col | type | notes |
|---|---|---|
| id | INTEGER PK | |
| match_id | INTEGER FK | |
| player_id | TEXT FK | |
| team | TEXT | `'green'` \| `'red'` |
| g | INTEGER | Goals |
| a | INTEGER | Assists |
| b | INTEGER | Blocks |
| ta | INTEGER | Throwaways (renamed from existing `t`) |
| d | INTEGER | Drops |
| stl | INTEGER | Stalled (offender, negative contribution) |
| pp | INTEGER | Points Played |

Unique constraint: `(match_id, player_id)`.

Indexes:
- `player_match (player_id)`
- `player_match (match_id)`
- `matches (matchday_id)`
- `matchdays (season_id)`

## Score Formula

Per match, per player:

```
score_match = (team_score - opp_score) / 2 + g + a + b - (ta + d) / 2 - stl
```

Where `team_score` and `opp_score` resolve from `matches.green_score` / `matches.red_score` based on `player_match.team`.

Season total per player: sum component fields across all `completed` matches in the season, then apply the formula once over the sums (algebraically equivalent because all operations are linear).

## State Machines

**Matchday status:** `upcoming` → { `completed`, `postponed`, `cancelled` }

- `upcoming`: default on creation. Editable.
- `completed`: admin-set. UI may suggest the transition when all child matches are terminal (`completed` or `cancelled`) with at least one `completed`, but does not force it.
- `postponed`: admin-set. Date may be edited; status returns to `upcoming` when admin chooses to. No auto-replacement matchday created.
- `cancelled`: terminal. All child matches forced to `cancelled`. Excluded from leaderboard.

**Match status:** `upcoming` → { `completed`, `cancelled` }

- `upcoming`: default.
- `completed`: admin saved scores + stats.
- `cancelled`: terminal. Excluded from leaderboard.

Status is the source of truth. `date`/`time` columns are display only — never drive state transitions.

## Leaderboard

Single aggregation query over `player_match` joined to `matches` and `matchdays`, filtered to one season and `m.status = 'completed'`.

```sql
SELECT
  pm.player_id,
  p.name, p.gender, p.role, p.number,
  COUNT(*)      AS matches_played,
  SUM(pm.pp)    AS pp,
  SUM(pm.g)     AS g,
  SUM(pm.a)     AS a,
  SUM(pm.b)     AS b,
  SUM(pm.ta)    AS ta,
  SUM(pm.d)     AS d,
  SUM(pm.stl)   AS stl,
  SUM(CASE WHEN pm.team='green' THEN m.green_score - m.red_score
           ELSE m.red_score - m.green_score END) AS pd,
  SUM(CASE WHEN pm.team='green' THEN 1 ELSE 0 END) AS apps_green,
  SUM(CASE WHEN pm.team='red'   THEN 1 ELSE 0 END) AS apps_red
FROM player_match pm
JOIN players  p  ON p.id = pm.player_id
JOIN matches  m  ON m.id = pm.match_id
JOIN matchdays md ON md.id = m.matchday_id
WHERE md.season_id = ? AND m.status = 'completed'
GROUP BY pm.player_id;
```

Score is computed in app layer from the aggregated sums:

```
score = pd / 2 + g + a + b - (ta + d) / 2 - stl
```

### Tiebreaker chain

Applied in order:

1. score DESC
2. pp DESC
3. g DESC
4. a DESC
5. b DESC
6. gender (`female` ranks above `male`)

```sql
ORDER BY score DESC, pp DESC, g DESC, a DESC, b DESC,
         CASE gender WHEN 'female' THEN 0 ELSE 1 END
```

### King & Queen

- **King** = player with `gender='male'` and highest season score. Tied males resolved by chain (gender step inert).
- **Queen** = player with `gender='female'` and highest season score. Same tiebreaker behavior.

Computed live during active season. Snapshotted to `seasons.king_player_id` / `seasons.queen_player_id` at archive, since stats can still be edited post-archive but awards should be permanent.

## Match Overview View

For displaying a single match: header + two team rosters with per-player stat rows.

**Header sources:**
- `matchdays.round_number`, `date`, `venue`
- `matches.match_number`, `green_score`, `red_score`
- MVP: player with the maximum `score_match` across both teams, tiebroken by Score → PP → G → A → B → Female. Computed on read.

**Per-row backing query:**

```sql
SELECT
  pm.*,
  p.name, p.gender, p.role, p.number,
  m.green_score, m.red_score, m.match_number,
  md.round_number, md.date, md.venue
FROM player_match pm
JOIN players  p  ON p.id = pm.player_id
JOIN matches  m  ON m.id = pm.match_id
JOIN matchdays md ON md.id = m.matchday_id
WHERE m.id = ?;
```

App layer computes `score_match` per row, splits rows by team, sorts each team by score DESC (then tiebreaker chain), and flags the row matching the global match max as MVP.

## Admin Lifecycle (matches Q6 option B)

1. **Create matchday** — admin sets date/time/venue/round. App auto-creates 2 empty `matches` rows (`status='upcoming'`, scores null).
2. **Pre-game roster assignment** — admin assigns players to teams for each match. Creates/updates `player_match` rows with `team` and stats=0. Editable until match marked `completed`.
3. **Enter results** — admin fills `green_score`, `red_score`, and stat fields on each `player_match`. Save sets `match.status='completed'`. MVP derived on read.
4. **Edit completed match** — allowed. Re-derives MVP and leaderboard automatically.
5. **Postpone / cancel** — admin can transition matchday or match status. Cancelled excluded from leaderboard via `WHERE` clause.
6. **Archive season** — admin starts new season. Current season's `is_active=0`, `ended_at=date('now')`, king/queen snapshotted.

## Migration

Existing DB (sample seed data only, no production data) is wiped. Drop all tables, rebuild from new schema. Re-seed with updated shape if seed flow is kept.

## Out of Scope

- Hat draft / team-shuffle algorithm (admin assigns manually for now).
- Live in-game stat tracking (post-game entry only).
- Per-point logs (only aggregate stats per player per match).
- Authentication beyond existing cookie-based admin password.
