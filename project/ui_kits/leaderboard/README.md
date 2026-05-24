# Hanoi Ultimate Club — UI Kit · Leaderboard

The leaderboard product is a **single web surface** with a top nav, the standings table as the hero, a matchday recap rail, and a player profile drawer. It's the only product in the design system right now.

## What's in this kit

| File | Purpose |
|---|---|
| `index.html` | Click-through prototype. Wires up nav, table, recap, profile drawer. |
| `NavBar.jsx` | Top nav — logo wordmark + view switcher + add-game CTA |
| `Leaderboard.jsx` | The big standings table — ranked player rows |
| `MatchdayCard.jsx` | Recap card for one game (the signature HUC card) |
| `PlayerCard.jsx` | Player profile drawer — big italic name, hero stats, mini game log |
| `_helpers.jsx` | Shared atoms: `RankChip`, `TeamBadge`, `StatTile`, `WLDChip`, `Avatar` |
| `data.js` | Fake league data (teams, players, games) |

## Running it
Just `open index.html`. React + Babel-standalone are loaded from CDN. No build step.

## Honest caveats
- **Only one team logo exists.** Other teams (Sharks, Hornets, Ravens) get colored circles + word marks. Once more team logos are designed, swap them in.
- **Sample data is fabricated** — names use realistic Vietnamese given names with diacritics to validate type rendering.
- **Stats schema follows Ultimate convention:** G (goals), A (assists), B (blocks), D (drops — failed catches), T (turns), STL (stalled), PP (points played). Score is the headline metric.
