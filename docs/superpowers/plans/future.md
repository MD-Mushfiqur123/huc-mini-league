# Future / Parked Ideas

> Out-of-scope items deferred past the Season 1 live event tracker.
> Captured: 2026-05-15.

Each entry is a candidate for its own brainstorming session and spec when its time comes.

## Parked elsewhere (have their own file)

- **Auto-draft roster generation** — see `docs/superpowers/plans/auto-draft.md`.

## Deferred

### Richer event model

- **Per-event timeline / possession chains.** UltiAnalytics-style every-pass log (Catch, Pull, etc.). Unlocks possession length, throw counts, per-line plus/minus, animated point replay.
- **Pull tracking.** Puller, hang time, OB / brick markers.
- **Match replay animation.** Reconstruct points visually from the event log. Requires the per-event model above.
- **Per-line analytics, on/off-court ratings.** Which 5-player combos perform best. Requires per-event model.

### Match operations

- **Mid-match team swap for a player.** Currently a player is locked to one team per match. Real-life cause: roster imbalance after a no-show.
- **Realtime leaderboard / score push to viewers during a match.** Spectator surface; needs a public live feed.
- **Stat-keeper login that isn't the existing admin.** Magic link per match for a designated keeper.

### League operations

- **Attendance / RSVP model.** Confirmed attendees per upcoming match. Prerequisite for auto-draft to be meaningful.
- **Gender quota enforcement on line selection.** Tracker blocks taking the field with an invalid mix per the league's rule. Requires the league rule to be specified first.

### Integrations

- **CSV import / UltiAnalytics interop.** Re-introduce if any team starts recording in UA on the sideline.
- **Multi-device concurrent stat-keeping.** Multiple stat-keepers per match with conflict resolution. Season 1 explicitly assumes one keeper, one device.

## When to revisit

Re-open these when:

- A concrete need surfaces from real Season 1 use.
- The base tracker has shipped and is stable.
- Each chosen item gets its own brainstorming → spec → plan cycle. Don't bundle.
