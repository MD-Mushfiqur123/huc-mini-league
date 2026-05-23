# FAQ page (Gì Vậy?) — design

Date: 2026-05-23
Status: Approved (pending implementation)

## Goal

Add a public-facing FAQ / guide page that explains the league format, rules, scoring formula, ranking + tiebreaker logic, and answers to common questions. Vietnamese UI. Single static page, no admin CRUD, no DB.

## Scope decisions (locked during brainstorming)

| Topic | Decision |
|---|---|
| Content source | Static — content lives in TSX file in the repo. No DB, no admin editor. |
| Page structure | Single-scroll page with sticky table of contents. Desktop = left rail; mobile = sticky top "Mục lục ▾" pill that opens a bottom-sheet of section links. |
| Route | `/faq` |
| Nav tab label | `Gì Vậy?` (added to `NavBar` + `BottomTabBar` as the 3rd public tab) |
| Content depth | Medium — bullet points + 1-2 examples per concept, one inline worked scoring example. ~400 words per section. |
| FAQ list | Flat list, no search, no tags. Seeded with 5 entries. |
| Source-of-truth linkage | Import `SCORE_FORMULA` from `lib/scoring.ts` and `TIEBREAKER_REST` from `lib/tiebreakers.ts`. Render via the constants so formula display can't drift from code. |

## File layout

```
app/faq/
  page.tsx              # server component — full page render
  FaqToc.tsx            # client component — sticky ToC + scroll-spy
  ScoringExample.tsx    # server component — worked-math diagram
  __tests__/
    page.test.tsx       # jsdom — renders sections, asserts constant wiring
    FaqToc.test.tsx     # smoke — anchor hrefs match section ids
```

`page.tsx` is a server component. It imports `SCORE_FORMULA` and `TIEBREAKER_REST` from `lib/` and renders 5 `<section id="...">` blocks. `<FaqToc/>` is a client component because it uses `useEffect` + `IntersectionObserver` for active-section highlight, and manages the mobile bottom-sheet open state. `<ScoringExample/>` is pure render — kept separate from `page.tsx` purely for readability.

## Nav integration

`components/NavBar.tsx` — add to the `tabs` array:

```ts
{ href: '/faq', label: 'Gì Vậy?' }
```

`components/BottomTabBar.tsx` — add to the `TABS` array with the same href/label. The `<nav>` grid is currently hard-coded `grid-cols-2`; flip it to `grid-cols-3` so the third tab gets equal width. Existing `pathname.startsWith(t.href)` active-state highlight works as-is.

Footer: no FAQ link added — nav surfaces are sufficient.

## Responsive layout

### Desktop (≥768px)

- `<NavBar>` unchanged at top
- Two-column flex inside `mx-auto max-w-5xl px-4`:
  - `<aside>` left, width 220px, sticky `top-[68px]`, contains `<FaqToc>` in rail mode
  - `<main>` right, prose max-width 65ch
- Sections stack vertically in `<main>`, each `<section id="...">` with a heading and body

### Mobile (<768px)

- `<NavBar>` unchanged (logo + season label)
- Sticky pill bar below `NavBar`: full-width button labeled `Mục lục ▾`. Tap opens a centered bottom-sheet modal listing the 5 section links. Tap a section link → smooth-scroll to anchor + close sheet.
- `<main>` below pill, single column full width
- `<BottomTabBar>` unchanged at bottom

### Anchor scrolling

Add to `app/globals.css`:

```css
html {
  scroll-behavior: smooth;
  scroll-padding-top: 80px;
}
```

`scroll-padding-top` ensures anchor jumps land below the sticky `NavBar` instead of behind it. The value matches existing sticky-element offsets used elsewhere in the app (e.g., leaderboard header `top-[68px]`).

## Section structure + content map

Five sections in order. Anchor IDs use unaccented kebab-case for URL friendliness.

### 1. `#the-thuc` — Thể thức giải (League format)

- 5v5 hat-format Ultimate Frisbee mini league
- Season config: `total_weeks` × `games_per_week` games. Phrased data-agnostic: "Mỗi mùa giải có nhiều tuần, mỗi tuần có nhiều trận."
- Hat reshuffle: đội có thể đổi giữa các trận trong cùng một tuần
- 2 đội mỗi trận: **TURTLE** (xanh) vs **DRAGON** (đỏ)
- Gender-mixed roster. Female-first tiebreaker (anchor link sang `#xep-hang`)

### 2. `#luat` — Luật chơi (Game rules)

- Ultimate Frisbee basics: không tiếp xúc thân thể, người chơi tự gọi lỗi, "spirit of the game"
- Match flow:
  - **Soft cap**: 50 phút. Nếu hết giờ trong khi đang chơi một điểm, đánh nốt điểm đó rồi kết thúc trận.
  - **Hard cap**: 55 phút. Nếu đồng hồ chạm 55 phút trước hoặc sau khi xong một điểm, trận kết thúc ngay lập tức.
- Bộ thống kê per-trận (1 dòng định nghĩa mỗi loại):
  - **G** — goal (ghi điểm)
  - **A** — assist (kiến tạo)
  - **B** — block (chặn đĩa của đối thủ)
  - **TA** — throwaway (ném hỏng, đối thủ nhặt được)
  - **D** — drop (rớt đĩa)
  - **STL** — steal (cướp đĩa từ đối thủ)
  - **C** — callahan (block ngay trong end zone, ghi điểm trực tiếp)
  - **PP** — point played (số điểm được tham gia)

### 3. `#tinh-diem` — Tính điểm (Scoring)

- Display the formula via `{SCORE_FORMULA}` from `lib/scoring.ts`, rendered in a monospace pill block
- Break down each term in a short bullet list (one line per term)
- Highlight callout: **STL bị trừ điểm** — thiết kế giải, không phải typo (matches CLAUDE.md note on STL)
- `<ScoringExample>`: worked example with fixed sample stats → expanded substitution → final number
- PD = team_score − opp_score, cộng dồn cả mùa cho leaderboard mùa, tính per-trận cho MVP

### 4. `#xep-hang` — Xếp hạng (Ranking + tiebreakers)

- Sắp xếp theo Score giảm dần
- Tiebreaker chain rendered as arrow-separated chips. Source:
  - Primary: `Score`
  - Female-first rule (hard-coded explanation, not a constant)
  - Rest: rendered from `TIEBREAKER_REST` array: `W → PP → G → A → B`
- King / Queen end-of-season awards: top male Score = King, top female Score = Queen. Snapshotted on season archive.
- MVP per trận: highest MatchScore, tiebroken using the same chain with primary = MatchScore

### 5. `#cau-hoi` — Câu hỏi thường gặp (FAQs)

Flat list of `<details>` elements (native HTML accordion). Seeded entries:

1. **"Tại sao tôi không có trong BXH?"** — Người chơi cần có ít nhất 1 trận hoàn thành để xuất hiện ở các bảng Top G/A/B/W/PP và panel King/Queen.
2. **"Vì sao STL lại bị trừ điểm?"** — Thiết kế giải. STL bị tính là cơ hội bỏ lỡ phòng ngự, không phải lỗi typo.
3. **"MVP được tính thế nào?"** — MatchScore cao nhất giữa hai đội trong trận đó. Hòa thì áp dụng tiebreaker chain (Nữ-first → W → PP → G → A → B).
4. **"Female-first tiebreaker là gì?"** — Khi hai cầu thủ hòa điểm, cầu thủ nữ được xếp trên cầu thủ nam trước khi xét các tiêu chí phụ.
5. **"Số tuần / trận của mùa giải có thể thay đổi không?"** — Admin chỉnh `total_weeks` và `games_per_week` khi mùa ở trạng thái `draft`. Khi mùa chuyển sang `active`, các trường này khoá lại.

## Styling

- Tailwind v4 with project tokens (`bg-green-500`, `text-ink-900`, `font-display`, etc.)
- Section headings: `text-2xl font-display` desktop, `text-xl` mobile
- Body prose: `max-w-prose text-base leading-relaxed`
- Inline stat name pills: `inline-flex rounded bg-ink-100 px-1.5 py-0.5 font-mono text-sm`
- `SCORE_FORMULA` display block: `block rounded-lg bg-ink-50 px-4 py-3 font-mono text-center text-lg`
- Tiebreaker chain chips: `inline-flex rounded-full bg-green-100 px-3 py-1 text-sm`, separated by `→` characters
- FAQ Q&A: native `<details>` + `<summary>`, no custom JS. `<summary>` cursor-pointer, padded; expanded body indented.
- ToC active link: `bg-green-100 text-green-900 font-semibold`
- ToC inactive link: `text-ink-600 hover:text-ink-900`

### Anti-patterns to avoid

- Do not combine `style={{ all: 'unset' }}` with `className` on ToC `<a>` or `<summary>` — inline `style` wipes the className (CLAUDE.md anti-pattern)
- Do not use `useInfoTooltip` here — the FAQ page is the explanation surface; tooltips would be redundant
- ToC links must be `<a href="#...">` not `<button>` — preserves native anchor behavior, back-button restore, and middle-click open

## `FaqToc` behavior

State (client):

- `activeId: string` — currently visible section, updated by `IntersectionObserver`
- `mobileSheetOpen: boolean` — controls bottom-sheet modal visibility

Effect:

- On mount, observe all `<section id="...">` elements. `rootMargin: '-80px 0px -50% 0px'` so the active section is the one near the top of the viewport.
- Click on a ToC link does NOT call `preventDefault` — native anchor scroll handles it, the smooth-scroll CSS rule does the easing. After click on mobile, close the sheet.

Desktop render: a `<nav>` containing a vertical list of `<a>` links, the active one styled distinctly.

Mobile render: the sticky pill button, plus a `<MobileInfoModal>`-style centered sheet listing the same links. Reuse the modal pattern from `components/Leaderboard.tsx` (`MobileInfoModal`) — dimmed backdrop, centered card, tap-outside-to-close, ESC-to-close.

## Testing

- `app/faq/__tests__/page.test.tsx` (`// @vitest-environment jsdom` + `afterEach(cleanup)`)
  - Renders all 5 section ids (`the-thuc`, `luat`, `tinh-diem`, `xep-hang`, `cau-hoi`)
  - Asserts `SCORE_FORMULA` value appears in the rendered DOM (drift guard: confirms the formula display reads from the constant, not a hard-coded duplicate)
  - Asserts every key in `TIEBREAKER_REST` appears in order inside the tiebreaker chain
  - Asserts ≥3 `<details>` elements render inside the `#cau-hoi` section
- `app/faq/__tests__/FaqToc.test.tsx`
  - Smoke: every ToC anchor's `href` matches an existing `<section id>` in the rendered page
- No E2E browser tests — manual smoke for scroll-spy + bottom-sheet on mobile viewport
- `npm run lint` + `npx tsc --noEmit` must pass
- Visual smoke at `/faq` on desktop and mobile viewport (devtools 360px width)

## Out of scope

- Admin CRUD for FAQ entries (decision Q1 = A: static only)
- Client-side search or tag filter on the FAQ list (decision Q5 = A)
- i18n framework — Vietnamese strings are hard-coded inline
- Print stylesheet
- Analytics on anchor jumps
- Screenshots or images in v1 (medium depth = bullets + one math diagram only)
- Linking out from leaderboard column tooltips into FAQ deep-anchors — future enhancement, not v1
