# PWA + Responsive Layout Design

## Goal

Make the HUC Mini League app installable as a PWA (manifest + icons + theme, no service worker) and fully responsive across mobile and desktop (single breakpoint at 768px). Public and admin surfaces both covered.

## Architecture

**Styling: Tailwind v4 utility classes with design tokens registered via `@theme`.**

Tailwind v4 is already imported in `app/globals.css` but unused. The migration registers existing CSS variables as Tailwind theme tokens so utilities like `bg-green-500`, `text-ink-900`, `font-display`, `md:flex-row` work natively. All inline `style={{...}}` props in components and pages get replaced with `className="..."` strings using these utilities.

**Breakpoint: single `md:` at 768px.**

Mobile-first. Default classes apply to mobile (<768px). `md:` prefix applies to ≥768px (desktop + tablet). No separate tablet treatment.

**PWA: installable only.**

Manifest + icons + theme color + apple-touch-icon. No service worker, no offline support, no caching.

## Design Tokens

Replace `:root` CSS variable block in `app/globals.css` with Tailwind `@theme` block:

```css
@import "tailwindcss";

@theme {
  --color-green-500: #74BB01;
  --color-green-600: #5FA000;
  --color-green-700: #3C813D;
  --color-green-800: #1F4D1F;
  --color-green-300: #B5DF4D;
  --color-green-100: #E8F5D2;
  --color-green-050: #F4FAE6;
  --color-red-500:   #E5342B;
  --color-red-600:   #C42118;
  --color-red-100:   #FDE2E0;
  --color-yellow-500: #FFD11A;
  --color-yellow-600: #E6B800;
  --color-yellow-100: #FFF6CC;
  --color-ink-900: #0F1410;
  --color-ink-700: #2A332B;
  --color-ink-500: #5C6B5E;
  --color-ink-300: #A8B3A9;
  --color-ink-200: #D6DCD3;
  --color-ink-100: #ECEFE8;
  --color-paper:   #FAFBF6;
  --font-sans:    'Be Vietnam Pro', system-ui, -apple-system, sans-serif;
  --font-display: 'Be Vietnam Pro', system-ui, sans-serif;
  --font-num:     'Be Vietnam Pro', ui-monospace, monospace;
  --breakpoint-md: 48rem;
}
```

Keep below the `@theme` block: existing `@font-face` declarations for Be Vietnam Pro, the `* { box-sizing }` reset, and the project-specific hover/transition rules that aren't expressible as utilities (`.huc-row:hover`, `.huc-btn`, `.huc-social`, `.huc-tip`, `.huc-tip-content`).

## PWA Manifest

File `public/manifest.webmanifest`:

```json
{
  "name": "HUC 5v5 Hat League",
  "short_name": "HUC 5v5",
  "description": "Hanoi Ultimate Club Mini Hat League — bảng xếp hạng, thống kê và lịch trận.",
  "start_url": "/",
  "scope": "/",
  "display": "standalone",
  "orientation": "portrait",
  "background_color": "#FAFBF6",
  "theme_color": "#74BB01",
  "lang": "vi",
  "icons": [
    { "src": "/icons/icon-192.png",          "sizes": "192x192", "type": "image/png", "purpose": "any" },
    { "src": "/icons/icon-512.png",          "sizes": "512x512", "type": "image/png", "purpose": "any" },
    { "src": "/icons/icon-maskable-192.png", "sizes": "192x192", "type": "image/png", "purpose": "maskable" },
    { "src": "/icons/icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
  ]
}
```

## Icon Generation

Script `scripts/gen-pwa-icons.mjs` uses `sharp` (added to `devDependencies`) to rasterize `public/assets/turtle-logo.svg` into PNGs:

- `public/icons/icon-192.png` — 192×192, SVG centered on `#FAFBF6` background, full size
- `public/icons/icon-512.png` — 512×512, SVG centered on `#FAFBF6` background, full size
- `public/icons/icon-maskable-192.png` — 192×192, SVG at 60% size centered on `#74BB01` background (safe-zone padding for maskable purpose)
- `public/icons/icon-maskable-512.png` — 512×512, SVG at 60% size centered on `#74BB01` background
- `public/icons/apple-touch-icon.png` — 180×180, identical composition to icon-192

Script is run once locally via `npm run icons`. Generated PNGs are committed to the repo (not regenerated at build time).

## Metadata

`app/layout.tsx` exports Next 16 Metadata + Viewport for PWA:

```typescript
export const metadata: Metadata = {
  title: 'HUC 5v5 · Hat League',
  description: 'Hanoi Ultimate Club Mini Hat League – bảng xếp hạng, thống kê và lịch trận.',
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, statusBarStyle: 'default', title: 'HUC 5v5' },
  icons: { apple: '/icons/apple-touch-icon.png' },
};

export const viewport: Viewport = {
  themeColor: '#74BB01',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};
```

## Mobile Layout Per Surface

**NavBar (`components/NavBar.tsx`).** Desktop (≥768px): unchanged — sticky top bar with logo, season label, two tabs, optional next-game text. Mobile (<768px): top bar shows logo + season label only; tabs and next-game text hidden.

**BottomTabBar (`components/BottomTabBar.tsx`, new).** Mobile-only (`md:hidden`). Fixed to viewport bottom at ~56px height. Two tabs: Bảng xếp hạng, Trận đấu. Active tab styled with green accent. Renders in `app/layout.tsx` outside the page content. Body content gets `pb-16 md:pb-0` to clear the bar.

**Leaderboard (`components/Leaderboard.tsx`).** Mobile: outer wrapper gets `overflow-x-auto`. First three columns (Rank chip, ±movement, Name+Score combined cell) become sticky via `sticky left-0 bg-white z-10` with a right border for visual separation. Remaining stat columns (G/A/B/D/TA/STL/PP/MP) scroll horizontally. On mobile the score moves into the Name cell so users see "name + score" pinned at all times. Desktop (≥768px): existing 13-column grid layout unchanged.

**PlayerProfile (`components/PlayerProfile.tsx`).** Season totals card uses `grid-cols-2 md:grid-cols-4` so the totals reflow to 2-up at mobile. Match log table wrapped in `overflow-x-auto` with the matchday + opponent column sticky-left.

**MatchOverview (`components/MatchOverview.tsx`).** Container goes `flex flex-col md:flex-row`. Each team panel takes full width on mobile, half width on desktop. MVP highlight chip flows inline.

**MatchdayCard (`components/MatchdayCard.tsx`).** Per-match rows already vertical-friendly. Padding scales: `p-4 md:p-6`. Score and MVP chips stay on the same row at mobile via flex-wrap.

**Footer (`components/Footer.tsx`).** Social links and copyright stack vertically on mobile (`flex-col md:flex-row`).

**Home page (`app/page.tsx`).** King/Queen panel: `flex-col md:flex-row` so each award card is full-width on mobile, half-width on desktop. Section below (leaderboard + matchday list) already vertical.

**Schedule list (`app/tran-dau/page.tsx`).** List of matchday cards. Reduce wrapper padding on mobile (`px-4 md:px-6`).

**Match overview page (`app/tran-dau/[matchId]/page.tsx`).** Same responsive treatment as `MatchOverview` component plus header padding scales.

**Admin login (`app/admin/login/page.tsx`).** Single-column form. Reduce horizontal padding mobile.

**Admin schedule (`app/admin/lich-tran/page.tsx`).** Matchday list cards reduce padding mobile.

**Admin Roster Editor (`components/admin/RosterEditor.tsx`).** Mobile: render a `<Tabs match1 | match2>` control at top (`md:hidden`); only the active match's player list is visible. Tab state held in local `useState`. Desktop (≥768px): both matches render side-by-side as today. Per-player row: name left, three team buttons (xanh/đỏ/nghỉ) right-aligned with `min-w-[44px] min-h-[44px]` for touch targets.

**Admin Upload (`components/admin/UploadForm.tsx`).** File picker + match selector stack vertically on mobile (`flex-col md:flex-row`). CSV preview table wrapped in `overflow-x-auto`.

**Admin Players list (`app/admin/dia-thu/page.tsx`).** Dual rendering: `<table className="hidden md:table">` on desktop, `<ul className="md:hidden">` on mobile. Mobile cards show name + gender chip + role + actions stacked.

**Admin Add Player (`app/admin/dia-thu/them/page.tsx`).** Single-column form throughout; reduce horizontal padding mobile.

**Admin Season (`app/admin/mua-giai/page.tsx`).** Single-column controls; reduce padding mobile.

**UI tokens (`components/ui/tokens.tsx`).** Convert `RankChip`, `ScoreFormula`, and any other token components from inline styles to Tailwind utilities. Behavior unchanged.

## File Inventory

**New:**
- `public/manifest.webmanifest`
- `public/icons/icon-192.png`
- `public/icons/icon-512.png`
- `public/icons/icon-maskable-192.png`
- `public/icons/icon-maskable-512.png`
- `public/icons/apple-touch-icon.png`
- `scripts/gen-pwa-icons.mjs`
- `components/BottomTabBar.tsx`

**Modified:**
- `app/globals.css`
- `app/layout.tsx`
- `package.json` (add `sharp` devDep + `icons` script)
- `components/NavBar.tsx`
- `components/Leaderboard.tsx`
- `components/PlayerProfile.tsx`
- `components/MatchOverview.tsx`
- `components/MatchdayCard.tsx`
- `components/Footer.tsx`
- `components/ui/tokens.tsx`
- `components/admin/RosterEditor.tsx`
- `components/admin/UploadForm.tsx`
- `app/page.tsx`
- `app/dia-thu/[id]/page.tsx`
- `app/tran-dau/page.tsx`
- `app/tran-dau/[matchId]/page.tsx`
- `app/admin/layout.tsx`
- `app/admin/login/page.tsx`
- `app/admin/dia-thu/page.tsx`
- `app/admin/dia-thu/them/page.tsx`
- `app/admin/ket-qua/page.tsx`
- `app/admin/lich-tran/page.tsx`
- `app/admin/lich-tran/[matchdayId]/sua/page.tsx`
- `app/admin/mua-giai/page.tsx`

## Testing

**Build verification.**
- `npx tsc --noEmit` reports 0 errors
- `npm run build` succeeds with 14 routes compiled
- Existing vitest suite (`lib/__tests__/*`) untouched, still 19/19 passing

**Visual regression — manual.** For each surface, test at 375px (iPhone SE) and 1280px (desktop) viewports.

Acceptance per surface:
- No horizontal page scroll at 375px (intentional horizontal scroll inside `overflow-x-auto` containers is allowed)
- All interactive elements (buttons, tabs, links) ≥40×40px touch target
- No text clipping or overflow
- Tabs and primary actions reachable in mobile thumb zone (lower half of screen)

Surfaces to test:
- `/` — home with King/Queen + leaderboard + matchday list
- Leaderboard sort interactions
- `/dia-thu/[id]` — player profile
- `/tran-dau/[matchId]` — match overview
- `/tran-dau` — schedule
- `/admin/login`
- `/admin/lich-tran` — schedule list
- `/admin/lich-tran/[matchdayId]/sua` — roster editor (mobile = tabs, desktop = grid)
- `/admin/ket-qua` — upload + preview
- `/admin/dia-thu` — players list (mobile = cards, desktop = table)

**PWA verification.**
- Chrome DevTools → Application → Manifest: parses without errors, all icons load
- Lighthouse PWA audit: installable check passes, theme color check passes
- Android Chrome: install prompt appears after the manifest, icons, `start_url`, and `display: standalone` are all present (requires HTTPS or localhost)
- iOS Safari: Add to Home Screen produces an icon sourced from `apple-touch-icon.png`
- Launched from home screen: app opens in standalone mode (no browser chrome)

**Icon generation script.** Run `npm run icons` locally; confirm 5 PNGs land in `public/icons/` with correct dimensions and visual appearance (turtle logo centered on paper bg for `any`, on green bg with padding for `maskable`).

## Out of Scope

- Service worker, offline support, response caching
- Push notifications
- App Store / Play Store wrappers (TWA, PWABuilder)
- Tablet-specific layouts (tablet inherits desktop layout above 768px)
- Dark mode
- Accessibility audit beyond touch target sizing
