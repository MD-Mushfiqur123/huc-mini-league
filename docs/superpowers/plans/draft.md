# Auto-Draft (Hat-Balance Roster Assignment)

> Status: parked — to be brainstormed as its own spec after the live event tracker ships.
> Owner: Thang.
> Captured: 2026-05-15.

## The idea

After each match finishes, the server auto-generates the roster for the next available match by pairing players from the season leaderboard:

- Sort confirmed attendees by current leaderboard rank.
- Pair #1 with last, #2 with second-to-last, etc. (hat-balance intent — strong + weak on the same team).
- If odd count, the middle player is assigned randomly (50/50 TURTLE / DRAGON).
- Each pair is then split between the two teams.

The goal: remove manual roster work between matches. Roster generation happens automatically as a side-effect of finishing the previous match.

## Why it goes in its own spec

Independent subsystem from the live event tracker:

- Tracker writes `point_events` → derives `player_match` aggregates.
- Auto-draft reads `leaderboard` → writes next match's `player_match` rows (team assignment only, all stats zeroed).

The only coupling is a single hook on match-finish. The tracker spec should preserve that extension point but not implement the draft.

## Open questions to resolve in the auto-draft spec

1. **Pair semantics.** "#1 pairs with last" — same team (hat-balance) or opposite teams (head-to-head)? Assumed same team.
2. **Pair → team assignment.** Within each pair, which player goes to TURTLE vs DRAGON? Options:
   - Top of pair always to TURTLE (systematic bias).
   - Snake/alternate across pairs (balanced).
   - Random per pair.
3. **Cold-start.** Round 1 has no leaderboard. Use random hat draft until round N, then switch to rank-based? What's N?
4. **Early-season noise.** After 1–2 rounds, ranks are dominated by a single match's variance. Pure rank pairing may overshoot the balance it's trying to achieve. Smoothing strategies: weight by `matches_played`, or use a rolling average.
5. **Gender quota.** 5v5 ultimate usually carries a gender mix rule. Pure-rank pairing ignores gender — could ship 5M vs 3M+2F. The draft must respect whatever gender rule the league has set. Capture that rule first.
6. **Attendance gate.** The draft must run on confirmed attendees for the next match, not the entire season pool. Where do RSVPs live? Need an attendance model before the draft is meaningful.
7. **Mid-season joiners.** A newcomer with zero stats ranks last → would always be paired with #1, distorting #1's ceiling for that match. Cap the pairing radius, or hold new players until they have N matches.
8. **Manual override.** Auto-generated roster must be editable on `/admin/dia-thu` before the match starts (injuries, late drops, captain's call). Auto-draft writes a draft; admin can revise.
9. **Predictability / drama.** Deterministic draft = players can predict the lineup the moment the previous match ends. Feature (transparency) or bug (kills the "draft reveal" energy)?
10. **King/Queen / MVP impact.** Top players never sharing a team distorts head-to-head dynamics that may matter for season awards. Worth modelling before locking the rule.
11. **Trigger point & timing.** Runs on `POST /api/matches/[id]/finish`? Or on `POST /api/matchdays/[id]/finalize`? What if matchday has 2 matches — does draft for match 2 run after match 1 finishes?
12. **Idempotency.** Re-finishing a match (e.g., undoing the finish, fixing data, finishing again) — does the draft re-run? Overwrite the prior assignment, or no-op if the next match already has a roster?

## Implications for the tracker spec (now)

The live tracker spec should preserve these extension points so auto-draft can land later without rework:

- **Match-finish is an explicit, hookable event.** `POST /api/matches/[id]/finish` is the seam. Future auto-draft hooks here.
- **Roster pre-population stays decoupled from the tracker.** Tracker reads whatever roster exists in `player_match`. It doesn't care whether it came from a manual `/admin/dia-thu` entry or an auto-draft.
- **`/admin/dia-thu` stays editable** (manual override path for auto-draft).
- **Leaderboard must be recomputed inside the same transaction as match-finish**, so the draft can read fresh ranks immediately after.
- **Attendance** is not yet a domain concept. The draft will need one. Flag for the draft spec.

## Next action

After the tracker ships and is in use, open a fresh brainstorming session pointed at this file to walk through the open questions above and produce a real spec at `docs/superpowers/specs/YYYY-MM-DD-auto-draft-design.md`.
