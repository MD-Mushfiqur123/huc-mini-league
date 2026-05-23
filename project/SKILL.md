---
name: huc-mini-league-design
description: Use this skill to generate well-branded interfaces and assets for the Hanoi Ultimate Club (HUC) 5v5 mini-league leaderboard product, either for production or throwaway prototypes/mocks/etc. Contains essential design guidelines, colors, type, fonts, assets, and UI kit components for prototyping.
user-invocable: true
---

Read the README.md file within this skill, and explore the other available files.

If creating visual artifacts (slides, mocks, throwaway prototypes, etc), copy assets out and create static HTML files for the user to view. If working on production code, you can copy assets and read the rules here to become an expert in designing with this brand.

If the user invokes this skill without any other guidance, ask them what they want to build or design, ask some questions, and act as an expert designer who outputs HTML artifacts _or_ production code, depending on the need.

## Quick orientation
- **Brand:** Hanoi Ultimate Club - King and Queen League (HUC 5v5). Leaderboards, player stats, matchday recaps.
- **Mood:** exciting, simple, sharp. Heavy italic display type. 2px ink borders. Flat offset drop shadows. No gradients, no blur.
- **Primary:** light pitch green `#74BB01`. **Deep brand:** `#3C813D`. **Accents:** red `#E5342B` (loss/danger), yellow `#FFD11A` (MVP/highlight).
- **Type:** Be Vietnam Pro (Google Fonts). Tabular numerals are core.
- **Icons:** Lucide outline. No emoji.

## Key files
- `colors_and_type.css` — drop into any HTML to get all design tokens + semantic type classes.
- `assets/turtle-logo.svg` — the one team mark we have (more teams TBD).
- `ui_kits/leaderboard/` — drop-in JSX components for the core surfaces.
- `preview/*.html` — visual reference cards for every token.

## Rules of thumb
1. Numbers are heroes. Make them huge, italic, tabular.
2. Borders are 2px solid ink. Shadows are flat offsets, not blurs.
3. Color is flat. No gradients except the turtle's shell (which is part of the mark).
4. Emoji: no. Unicode icons: no. Lucide SVGs only.
5. Player names keep their Vietnamese diacritics.
6. Scores use en-dash: `13–8`, not `13-8`.
