# Clickable player names — link to profile

## Goal

Every public-surface render of a player name navigates to that player's profile page (`/dia-thu/[id]`).

## Audit of existing surfaces

| Surface | Status | Notes |
| --- | --- | --- |
| `components/Leaderboard.tsx` desktop rows | Already clickable | Whole row wrapped in `<Link>` at lines 177, 198 |
| `components/Leaderboard.tsx` mobile rows | Already clickable | Whole row wrapped in `<Link>` at line 111 |
| `app/page.tsx` King / Queen / Top G·A·B·W tiles | Already clickable | Each tile wrapped in `<Link>` at line 167 |
| `app/page.tsx` Top PP panel | Already clickable | Row wrapped in `<Link>` at line 181 |
| `components/PlayerProfile.tsx` | N/A | Renders only the profile owner's name (self-link is useless) |
| `components/MatchOverview.tsx` MVP banner | **Not clickable** | Bare `<span>` at line 57 |
| `components/MatchOverview.tsx` TeamTable rows | **Not clickable** | Bare row `<div>` at lines 129-138 |

Only `MatchOverview.tsx` has gaps.

## Changes

### MVP banner — wrap name span

Lines 53-60 of `MatchOverview.tsx`. The `★ MVP` chip stays a label; only the name becomes a link.

```tsx
{mvp && (
  <div className="mt-3 flex items-center gap-2.5">
    <span className="rounded bg-ink-900 px-2 py-0.5 font-sans text-[10px] font-black tracking-wider text-yellow-500">★ MVP</span>
    <Link href={`/dia-thu/${mvp.player_id}`} className="no-underline">
      <span className="font-sans text-sm font-extrabold text-ink-900">
        {roster.find(r => r.player_id === mvp.player_id)?.name}
      </span>
    </Link>
  </div>
)}
```

### TeamTable row — wrap whole row

Lines 129-138 inside `TeamTable`. Whole row becomes the click target, mirroring `Leaderboard.tsx` mobile rows.

```tsx
{enriched.map(r => (
  <Link key={r.player_id} href={`/dia-thu/${r.player_id}`} className="block no-underline">
    <div className={`grid cursor-pointer items-center gap-1.5 border-b border-ink-100 px-4 py-2.5 ${r.player_id === mvpId ? 'bg-yellow-100' : 'bg-white'}`} style={{ gridTemplateColumns: '20px minmax(0,1fr) 60px 30px 30px 30px 30px 30px 30px 30px' }}>
      <span className="font-sans text-[11px] font-black text-ink-900">{r.player_id === mvpId ? '★' : ''}</span>
      <span className="font-sans text-[13px] font-bold text-ink-900">{r.name}</span>
      <span className="text-right font-num text-[15px] font-black italic tabular-nums text-green-700">{formatScore(r.score)}</span>
      {(['g','a','b','ta','d','stl','pp'] as const).map(k => (
        <span key={k} className="text-right font-num text-[13px] font-bold tabular-nums text-ink-700">{r[k]}</span>
      ))}
    </div>
  </Link>
))}
```

- `key` moves from inner `<div>` to `<Link>`.
- `cursor-pointer` added to inner `<div>` (matches `Leaderboard.tsx:178`).
- Inner grid + min-width wrapper preserved unchanged — horizontal scroll on narrow viewports still works because `Link.className="block"` does not affect the parent `overflow-x-auto`.

### Imports

`MatchOverview.tsx` needs `import Link from 'next/link'` at the top if not already present.

## Visual affordance

No underline, no color change. `className="no-underline"` on every `<Link>`. Matches existing leaderboard + home-page convention: rows look like plain text, cursor changes on hover (desktop) or tap navigates (mobile).

## Out of scope

- Admin tracker / admin edit screens (admin already navigates via own UI).
- Adding hover underline / distinct link color (rejected in brainstorm — consistency with leaderboard wins).
- `PlayerProfile.tsx` self-name (self-link useless).

## Testing

Manual smoke only:
1. Open `/tran-dau/[any-completed-matchId]`.
2. Click MVP name → lands on `/dia-thu/[mvp-id]`.
3. Click any team-table row (TURTLE or DRAGON) → lands on that player's profile.
4. Horizontal scroll on team table still works on narrow viewports.

No new unit tests — pure markup/link change, no logic.
