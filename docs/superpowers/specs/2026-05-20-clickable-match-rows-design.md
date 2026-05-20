# Clickable Match Rows — Public Surface

**Date:** 2026-05-20
**Status:** Approved (design phase)

## Goal

The per-game detail page at `/tran-dau/[matchId]` already renders scoreboard, MVP, and per-player stats for both teams, but no public surface links to it. The page is reachable only by typing the URL. Add link affordances so users can drill from existing list/profile surfaces into a specific game.

## Scope

In: two public surfaces gain links to `/tran-dau/[matchId]`.

1. `components/MatchdayCard.tsx` — `MatchRow` (rendered inside the all-weeks list at `/tran-dau`).
2. `components/PlayerProfile.tsx` — per-match log `<article>` (rendered inside `/dia-thu/[id]`).

Out: home-page panels (King/Queen, Top G/A/B/W/PP), MVP-badge linking, leaderboard rows, admin surfaces, new aggregate views.

## Approach

Wrap the clickable element in a Next `<Link>` so the whole card/row becomes the tap target. Preserves prefetch, middle-click "open in new tab", and avoids the client-component overhead of a `router.push` handler. Mirrors the pattern already in use at `app/admin/lich-tran/page.tsx:64-78` (upcoming/past week list items).

## Changes

### `components/MatchdayCard.tsx`

- `MatchRow` currently returns a `<div>` in two branches: one for `completed` (score line), one for `upcoming` / `cancelled` (placeholder with circles).
- Convert both branches' root `<div>` to a `<Link>` pointing at `/tran-dau/${match.id}`, **except** when `match.status === 'cancelled'` — keep that as a non-link `<div>` (no useful detail to surface for cancelled games; placeholder already renders at `opacity-40`).
- Preserve existing layout classes; add `no-underline text-inherit` on the Link so type styling stays put.
- The enclosing `<article>` for the whole matchday stays a static container — linking happens per match, not per matchday.

### `components/PlayerProfile.tsx`

- Per-match log card currently renders as `<article className="overflow-hidden rounded-xl ...">`.
- Convert outer element to `<Link href={`/tran-dau/${g.match_id}`} className="block no-underline text-inherit overflow-hidden rounded-xl ...">`.
- Inner markup unchanged.

## Status behavior

| Match status | Linked? | Reason |
|---|---|---|
| `completed` | yes | Detail page shows full stats and MVP. |
| `upcoming` | yes | Detail page renders roster + scoreboard skeleton; useful for previewing teams. |
| `cancelled` | no | No useful detail; row already dimmed. |

`PlayerProfile` only logs matches the player actually played in (all `completed`), so the cancelled-case does not apply there — every log card links.

## Markup constraints

- No nested `<a>`. Both subtrees are currently link-free, so wrapping the outer element is safe. If future work adds inner links, those must be hoisted out or replaced with buttons.
- Do not combine `style={{ all: 'unset' }}` with a styling `className` (per `CLAUDE.md` anti-pattern). Use `<Link>` directly with `block`/`flex` + `no-underline` + `text-inherit`.

## Testing

- Manual: from `/tran-dau`, tap a match row → land on `/tran-dau/[matchId]`. From `/dia-thu/[id]`, tap a log card → same. Verify cancelled rows are inert.
- No unit-test changes needed (presentational components, no behavior logic added). The link target is constant-format; routing is exercised by existing pages.

## Out-of-scope follow-ups

- Linking from home-page panels (would need disambiguating which game a season-aggregate stat ties to).
- MVP-badge deep-linking (the row already covers it).
- Admin-side entry points to the public detail page.
