# Hanoi Ultimate Club — Design System

> Hanoi Ultimate Club - King and Queen League · leaderboard & player stats

This design system powers the screens, summaries, and shareable assets for the **Hanoi Ultimate Club - King and Queen League** — a hat-style competition where players are drawn into a fresh team mix every matchday. The product is two surfaces:

1. **Landing page** — league-wide leaderboard with individual player stats (G / A / D / T / Stalled / Points Played / Passes), sortable by any column, ranking everyone across the season.
2. **Player profile page** — the centerpiece — heavy focus on game-by-game history. Hero stats, a goals+assists sparkline, and a card per game showing which team they were drafted to that week, the score, and their line.

There are only **two teams** in rotation: **TURTLE** (light green) and **DRAGON** (red, placeholder until its mark is designed). Players carry a per-team appearance count, never a fixed team affiliation.

The mood is **exciting, simple, and sharp** — bold typography, tight tabular numbers, hard 2px borders and offset drop-shadows, with a clean white paper background. Color does the heavy lifting: pitch green for the brand, a sharp red for losses / hot streaks, a candy yellow for MVP highlights.

---

## Sources

| Source | What it is |
|---|---|
| `uploads/HUC_TURTLE - Quang Nguyen Tran.pdf` | The **TURTLE team logo** (one of the Hanoi Ultimate Club teams). Vector PDF authored in CorelDRAW X6. Extracted to `assets/turtle-logo.svg`. |

> **Note for the reader / future agent:** the user provided only the TURTLE logo and a brief. Other team logos, screenshots, and the canonical color picker were **not** supplied — every other token in this system (red, yellow, neutrals, type, spacing) is derived from the brief ("exciting, simple, sharp", primary light green, accents red & yellow) and the colors lifted directly from the logo. **Confirm with the user before treating these as final.**

---

## At a glance

- **Brand colors:** `--green-500 #74BB01` (logo body) · `--green-700 #3C813D` (shell) · `--red-500 #E5342B` · `--yellow-500 #FFD11A`
- **Typography:** [Be Vietnam Pro](https://fonts.google.com/specimen/Be+Vietnam+Pro) — loaded via Google Fonts. Weights 400 / 500 / 600 / 700 / 800 / 900 (+ italics for display).
- **Iconography:** [Lucide](https://lucide.dev/) outline icons via CDN. No custom icon font.
- **Numerals:** Tabular, often italic and heavy. Numbers ARE the design.

---

## CONTENT FUNDAMENTALS

### Language
**The product is in Vietnamese.** Every UI string, every recap sentence, every empty state is written in Vietnamese. The only English words that pass through are **Ultimate-specific terms** that the community already uses in English at the pitch:

| Stays English | Translates |
|---|---|
| Goal, Assist, Block, Drop, Turnover, Stall / Stalled, Points Played, Handler, Cutter, Layout, Pull, Disc, Hat League, MVP, Streak | Player → Đĩa thủ · Team → Đội · Match / Game → Trận · Matchday / Round → Vòng · Season → Mùa · Leaderboard → Bảng xếp hạng · Profile → Hồ sơ · Today → Hôm nay · Next → Tiếp theo |

The stat-column abbreviations (G, A, B, D, T, STL, PP) stay English — they're letter-codes the community recognises.

### Voice
Loud, short, confident. **Sideline chatter, not press release.** This is a hat-league club, not the AUDL — keep it warm, never corporate.

- **Headlines shout.** UPPERCASE eyebrows ("VÒNG 4 · 18/11"), then a punchy human title underneath ("Quang ghi 5 goals dẫn dắt Turtle").
- **Numbers lead, narration follows.** "8 G · 3 A · 0 T" is the headline. The sentence is a chaser.
- **Address the player directly on the profile page** ("Mùa này bạn đã chơi 12 trận…"). Recaps narrate in third person.
- **Player names keep their diacritics.** Quang Nguyễn Trân, never Quang Nguyen Tran. The font (Be Vietnam Pro) is chosen specifically for this.
- **Mixed-language sentences are fine** when natural: "Linh ghi điểm quyết định bằng cú layout."

### Casing
- **Eyebrows / labels / stat headers:** UPPERCASE, letter-spaced (`--ls-shout`). "GOALS", "ASSISTS", "+/–", "MATCHDAY 4".
- **Headlines:** Sentence case ("Turtle bites back"), never Title Case.
- **Body:** Sentence case.
- **Team names:** ALL CAPS in tables and badges ("TURTLE", "SHARKS"). Mixed case in prose ("Turtle won 13–8").

### Punctuation & numbers
- **En-dash for scores:** `13–8`, never `13-8`.
- **Plus-sign for positive +/–:** `+7`, `–3` (en-dash, not hyphen).
- **No "Place" or "th".** Use the standalone number with the rank chip: `1` in a gold pill, not "1st place".
- **Stat dot separators:** `8 G · 3 A · 0 T` — middle dot with thin spaces.

### Emoji & decoration
- **Emoji: no.** Not in product UI, not in match recaps. A single 🔥 may appear in playful Tweaks/marketing copy only.
- **Unicode icons: no.** Use Lucide SVGs for everything.
- **Logo mascot is the only "cute" element.** Everything else stays sharp.

### Examples

| Surface | Copy |
|---|---|
| Eyebrow | `VÒNG 4 · 18/11 · KING & QUEEN` |
| Headline | `Quang ghi 5 goals dẫn dắt Turtle` |
| Stat callout | `8 G · 3 A · +7` |
| Profile lead | `Quang đã chơi 12 trận mùa này. Cứ 4 đường chuyền lại có 1 goal.` |
| Empty state | `Chưa có trận nào. Quay lại sau vòng 1.` |
| Toast on win | `Đã ghi nhận trận đấu. Turtle giờ 3 thắng – 1 thua.` |
| Game-card chip | `ĐẤU CHO TURTLE`, `THẮNG` / `THUA`, `★ MVP` |

---

## VISUAL FOUNDATIONS

### Colors
The palette is **pitch green + paper + ink**, with red and yellow as semantic accents only.

- **Primary action / brand surface:** `--green-500` (light pitch green, lifted from the turtle).
- **Headlines, deep accents, secondary brand:** `--green-700` (the shell green).
- **Backgrounds:** `--paper` (#FAFBF6, warm off-white) is the canvas. White cards sit on top.
- **Loss / red streak / danger:** `--red-500` (#E5342B) — used sparingly, never as background.
- **MVP / highlight / matchday header bar:** `--yellow-500` (#FFD11A) — used as a solid fill block, often with black ink on top for max sharpness.
- **Ink:** Near-black `--ink-900` (#0F1410), never pure `#000`. All text uses ink, never gray-on-gray.

Gradients are **not** part of the system. Color is flat. The only exception is the turtle logo's two-tone shell, which is part of the mark, not the system.

### Typography
**Be Vietnam Pro** for everything. It's a Vietnamese-designed sans with great diacritic support, a tight italic, and a heavy black weight that we lean on for stat numerals.

- **Display headlines:** 900 weight, italic, tracked tight (`--ls-tight`). Italic gives motion.
- **Section titles:** 800 weight, regular (not italic).
- **Body:** 400/500, 15px.
- **Stat numerals:** 800–900 weight, `font-variant-numeric: tabular-nums`, often italic for the hero number.
- **Eyebrows:** 800, 12px, UPPERCASE, letter-spaced 0.14em.

### Backgrounds
- **Pages:** `--paper` solid. No imagery, no patterns by default.
- **Cards:** `--white` with a 1px `--border-hair` hairline + a 4px offset solid-ink drop shadow (`--shadow-3`). This is the **signature card style** — it reads sharp and editorial, not webby.
- **Hero/feature blocks:** Solid `--green-500` or `--yellow-500` fills with ink text on top.
- **Full-bleed imagery:** Reserved for photo cards on team pages — when used, photos run black & white with a green duotone overlay so they harmonize.

### Animation
Restrained.
- **Hover:** color shifts (e.g. button: `--green-500 → --green-600`) and a 2px lift via translate (`translateY(-2px)`); shadow becomes `--shadow-2`. `--dur-fast` (120ms), `--ease-out`.
- **Press:** translate back to 0, shadow collapses to `--shadow-1`. No scale.
- **Entry:** card mounts fade + 8px slide-up over `--dur-base`. List rows stagger 30ms.
- **Score reveal:** the only "pop" — number ticks from `0 → final` in 500ms with `--ease-pop`. Reserved for MVP cards and big scores. **No** bouncy CTAs anywhere else.

### Hover & press states
- **Buttons:** Hover → darker fill + 2px lift. Press → flat, no lift.
- **Cards (clickable):** Hover → shadow grows from `--shadow-2` to `--shadow-3`, 2px translate-up.
- **Table rows:** Hover → background `--green-050`. The whole row, edge-to-edge.
- **Icon buttons:** Hover → background `--green-100`.

### Borders
- **Hairline (1px) for table dividers, card edges:** `--border-hair`.
- **Sharp (2px solid ink) for chips, primary buttons, badges:** This is the **signature** — every brand surface gets a 2px solid black-ink outline. It's what makes the system feel "sharp".
- **Thick (3px) for hero callouts:** Reserved for MVP cards and match result banners.
- Borders are **always solid**. No dashed, no dotted.

### Shadows
- **`--shadow-1`** — 1px hairline under inputs.
- **`--shadow-2`** — `0 2px 0 ink-900`: a flat ink offset. Default for chips and buttons. Reads like newsprint, not glassmorphism.
- **`--shadow-3`** — `0 4px 0 ink-900`: card lift. The big one.
- **`--shadow-pop`** — soft blurred shadow. Used ONLY for transient layers (modals, toasts, dropdowns), never on resting elements.
- **No inset shadows.** No glow. No tinted shadows.

### Layout
- **Page max-width:** 1240px, gutter 24px on desktop, 16px on mobile.
- **Grid:** 12-col on desktop, 4-col on mobile. Leaderboard table spans full content width.
- **Vertical rhythm:** 8px base. Headers 32px above content. Cards stack with 16px gap.
- **Fixed elements:** Top nav bar only — 64px tall, paper-color with a 1px hairline bottom. No sticky CTAs, no floating toolbars.

### Transparency & blur
- **Transparency:** Limited to overlays (modal scrim at `rgba(15,20,16,0.6)`) and the green-duotone photo overlay.
- **Blur:** None. The aesthetic is sharp; blurry backdrops feel wrong.

### Imagery
- **Photos** (player headshots, action shots): converted to **black & white** with a `--green-500` multiply overlay at 40%. Gives the system a unified "this is HUC" feel without needing pristine source material. Falls back to a player-initials avatar (ink-on-yellow circle) when no photo exists.
- **Mood:** warm, slightly grainy, never glossy.

### Corner radii
- **Sharp (2–4px):** chips, badges, table cells. This is the dominant feel.
- **Card (12px):** content cards.
- **Pill (999px):** rank chips, filter pills, avatars.
- **Never:** 16px+ blob radii. The system is angular, not soft.

### Card anatomy
A standard HUC card:
```
┌─────────────────────────────────────┐ ← 1px hair border
│  EYEBROW (UPPERCASE, GREEN-700)     │
│                                     │
│  Big Headline · 28–40px · ink-900   │
│                                     │
│  Body copy, 15px, ink-700           │
└─────────────────────────────────────┘
   └── 0 4px 0 ink-900 (sharp drop)
```

Cards never have left-border accent stripes. They never have a pastel tint background. They are white-on-paper with hard edges.

---

## ICONOGRAPHY

The system uses **[Lucide](https://lucide.dev/)** for all UI icons (chevrons, search, share, trophy, calendar, etc). Loaded from CDN — no local font, no SVG sprite.

```html
<script src="https://unpkg.com/lucide@latest/dist/umd/lucide.min.js"></script>
<i data-lucide="trophy"></i>
<script>lucide.createIcons();</script>
```

**Why Lucide:** outline style at 1.75px stroke matches the sharp 2px-border feel of our chips and buttons. The lineweight feels editorial, not "app-y".

**Substitution flag:** the user did not specify an icon system. Lucide is a substitution choice. Swap if needed.

**Other icon use:**
- **Emoji:** none. (Brand voice is sharp; emoji read as casual social media.)
- **Unicode pictographs:** none.
- **Custom SVGs:** the **TURTLE team logo** is the one piece of custom artwork (`assets/turtle-logo.svg`). Future team logos should follow its style: single mascot inside a green disc, two-tone shell, white linework, no text inside the mark.

**Stat-row "icons":** in the leaderboard, we use **letter glyphs** (`G` goals, `A` assists, `B` blocks, `D` drops, `T` turns, `STL` stalled, `PP` points played) styled as small `--green-700` text headers, not icons. This is intentional — Ultimate stats are letter-coded by tradition.

---

## INDEX — Files in this design system

```
.
├── README.md                  ← you are here
├── SKILL.md                   ← skill manifest (for Claude Code use)
├── colors_and_type.css        ← all design tokens as CSS custom properties
│
├── assets/
│   └── turtle-logo.svg        ← TURTLE team mark (extracted from PDF)
│                                  DRAGON logo: TBD (placeholder red disc used)
│
├── fonts/                     ← Be Vietnam Pro · 9 weights × roman + italic
│   └── README.md
│
├── preview/                   ← Design System tab cards (20 of them)
│   └── … (colors, type, spacing, components, brand)
│
└── ui_kits/
    └── leaderboard/
        ├── README.md
        ├── index.html         ← interactive click-thru
        ├── data.js            ← fake hat-league data (12 players, 4 games)
        ├── _helpers.jsx       ← RankChip, TeamBadge, WLDChip, Avatar, etc.
        ├── NavBar.jsx         ← top nav · view switcher · log-game CTA
        ├── Leaderboard.jsx    ← landing page · sortable stats table
        ├── MatchdayCard.jsx   ← signature HUC card · score + MVP
        └── PlayerProfile.jsx  ← full-page profile · game-by-game history
```
