# PWA + Responsive Layout Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make HUC Mini League installable as PWA and fully responsive across mobile (<768px) and desktop (≥768px) for all public and admin surfaces.

**Architecture:** Migrate inline styles in all components/pages to Tailwind v4 utility classes. Register existing design tokens (colors, fonts, breakpoint) via `@theme` block in `globals.css`. Add web manifest + PWA icons + viewport metadata. Add a mobile-only `BottomTabBar` for public navigation; collapse the existing top `NavBar` on mobile. Responsivize the admin shell to expand beyond 480px on desktop. Per-component responsive rules per spec.

**Tech Stack:** Tailwind v4 (already installed), Next.js 16 Metadata + Viewport API, `sharp` for icon rasterization, React 19, TypeScript.

**Commits:** Every commit uses `git -c commit.gpgsign=false commit -m "..."`. Branch is `main`.

**Reference spec:** `docs/superpowers/specs/2026-05-15-pwa-responsive-design.md`.

---

## File Structure

**New:**
- `public/manifest.webmanifest` — PWA manifest
- `public/icons/icon-192.png`, `icon-512.png`, `icon-maskable-192.png`, `icon-maskable-512.png`, `apple-touch-icon.png`
- `scripts/gen-pwa-icons.mjs` — one-shot icon rasterizer
- `components/BottomTabBar.tsx` — mobile-only public nav

**Modified:**
- `app/globals.css` — `@theme` block with tokens
- `app/layout.tsx` — metadata + viewport + BottomTabBar mount
- `package.json` — `sharp` devDep + `icons` script
- All component files in `components/` (Tailwind migration)
- All page files in `app/` (Tailwind migration + responsive)
- `app/admin/lich-tran/[matchdayId]/sua/RosterEditor.tsx` — match tabs at mobile
- `app/admin/ket-qua/UploadForm.tsx` — Tailwind + responsive

---

## Task Conventions

When a step says "replace X file content with Y", the engineer overwrites the file with exactly the content shown. Comments and inline style props convert to Tailwind classes. Preserve all imports, props, prop types, and runtime behavior — only the styling layer changes.

Tailwind classes used throughout reference these design tokens (registered in Task 1):
- Colors: `green-050 100 300 500 600 700 800`, `red-100 500 600`, `yellow-100 500 600`, `ink-100 200 300 500 700 900`, `paper`
- Fonts: `font-sans`, `font-display`, `font-num`
- Breakpoint: `md:` = ≥768px

Custom utilities still required (non-expressible as utilities) stay in `globals.css` below the `@theme` block: `huc-row`, `huc-btn`, `huc-social`, `huc-tip`, `huc-tip-content`, `@font-face` declarations.

---

## Task 1: Tailwind theme tokens + globals.css migration

**Files:**
- Modify: `app/globals.css`

- [ ] **Step 1: Replace `app/globals.css` content**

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

@font-face { font-family: 'Be Vietnam Pro'; font-style: normal; font-weight: 100; font-display: swap; src: url('/fonts/BeVietnamPro-Thin.ttf') format('truetype'); }
@font-face { font-family: 'Be Vietnam Pro'; font-style: italic; font-weight: 100; font-display: swap; src: url('/fonts/BeVietnamPro-ThinItalic.ttf') format('truetype'); }
@font-face { font-family: 'Be Vietnam Pro'; font-style: normal; font-weight: 200; font-display: swap; src: url('/fonts/BeVietnamPro-ExtraLight.ttf') format('truetype'); }
@font-face { font-family: 'Be Vietnam Pro'; font-style: italic; font-weight: 200; font-display: swap; src: url('/fonts/BeVietnamPro-ExtraLightItalic.ttf') format('truetype'); }
@font-face { font-family: 'Be Vietnam Pro'; font-style: normal; font-weight: 300; font-display: swap; src: url('/fonts/BeVietnamPro-Light.ttf') format('truetype'); }
@font-face { font-family: 'Be Vietnam Pro'; font-style: italic; font-weight: 300; font-display: swap; src: url('/fonts/BeVietnamPro-LightItalic.ttf') format('truetype'); }
@font-face { font-family: 'Be Vietnam Pro'; font-style: normal; font-weight: 400; font-display: swap; src: url('/fonts/BeVietnamPro-Regular.ttf') format('truetype'); }
@font-face { font-family: 'Be Vietnam Pro'; font-style: italic; font-weight: 400; font-display: swap; src: url('/fonts/BeVietnamPro-Italic.ttf') format('truetype'); }
@font-face { font-family: 'Be Vietnam Pro'; font-style: normal; font-weight: 500; font-display: swap; src: url('/fonts/BeVietnamPro-Medium.ttf') format('truetype'); }
@font-face { font-family: 'Be Vietnam Pro'; font-style: italic; font-weight: 500; font-display: swap; src: url('/fonts/BeVietnamPro-MediumItalic.ttf') format('truetype'); }
@font-face { font-family: 'Be Vietnam Pro'; font-style: normal; font-weight: 600; font-display: swap; src: url('/fonts/BeVietnamPro-SemiBold.ttf') format('truetype'); }
@font-face { font-family: 'Be Vietnam Pro'; font-style: italic; font-weight: 600; font-display: swap; src: url('/fonts/BeVietnamPro-SemiBoldItalic.ttf') format('truetype'); }
@font-face { font-family: 'Be Vietnam Pro'; font-style: normal; font-weight: 700; font-display: swap; src: url('/fonts/BeVietnamPro-Bold.ttf') format('truetype'); }
@font-face { font-family: 'Be Vietnam Pro'; font-style: italic; font-weight: 700; font-display: swap; src: url('/fonts/BeVietnamPro-BoldItalic.ttf') format('truetype'); }
@font-face { font-family: 'Be Vietnam Pro'; font-style: normal; font-weight: 800; font-display: swap; src: url('/fonts/BeVietnamPro-ExtraBold.ttf') format('truetype'); }
@font-face { font-family: 'Be Vietnam Pro'; font-style: italic; font-weight: 800; font-display: swap; src: url('/fonts/BeVietnamPro-ExtraBoldItalic.ttf') format('truetype'); }
@font-face { font-family: 'Be Vietnam Pro'; font-style: normal; font-weight: 900; font-display: swap; src: url('/fonts/BeVietnamPro-Black.ttf') format('truetype'); }
@font-face { font-family: 'Be Vietnam Pro'; font-style: italic; font-weight: 900; font-display: swap; src: url('/fonts/BeVietnamPro-BlackItalic.ttf') format('truetype'); }

* { box-sizing: border-box; }

html, body {
  margin: 0;
  padding: 0;
  background: var(--color-paper);
  font-family: var(--font-sans);
  color: var(--color-ink-900);
  -webkit-font-smoothing: antialiased;
}

.huc-row:hover { background: var(--color-green-100) !important; }
.huc-btn { transition: transform 120ms cubic-bezier(0.2,0.7,0.2,1), box-shadow 120ms; }
.huc-btn:hover  { transform: translateY(-1px); }
.huc-btn:active { transform: translateY(2px) !important; box-shadow: none !important; }
.huc-social { transition: transform 120ms, background 120ms; }
.huc-social:hover  { transform: translateY(-1px); background: var(--color-green-100) !important; }

.huc-tip { position: relative; }
.huc-tip-content {
  display: none;
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  z-index: 40;
  background: #fff;
  border: 2px solid var(--color-ink-900);
  border-radius: 10px;
  box-shadow: 0 6px 24px -8px rgba(15,20,16,0.25), 0 2px 0 var(--color-ink-900);
  padding: 12px 14px;
  min-width: 200px;
  white-space: normal;
  text-align: left;
}
.huc-tip:hover .huc-tip-content { display: block; }
```

- [ ] **Step 2: Verify build still compiles**

Run: `npx tsc --noEmit && npm run build`
Expected: 0 errors, 14 routes compiled.

- [ ] **Step 3: Commit**

```bash
git add app/globals.css
git -c commit.gpgsign=false commit -m "style(theme): register design tokens in Tailwind @theme block"
```

---

## Task 2: PWA manifest + metadata

**Files:**
- Create: `public/manifest.webmanifest`
- Modify: `app/layout.tsx`

- [ ] **Step 1: Create manifest**

Write `public/manifest.webmanifest`:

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

- [ ] **Step 2: Update `app/layout.tsx`**

Replace entire file content with:

```typescript
import type { Metadata, Viewport } from 'next';
import './globals.css';
import BottomTabBar from '@/components/BottomTabBar';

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

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <body className="min-h-screen flex flex-col pb-16 md:pb-0">
        {children}
        <BottomTabBar />
      </body>
    </html>
  );
}
```

This references `BottomTabBar` which will be created in Task 4. Until then build will fail. Skip build verification in this task; verify after Task 4.

- [ ] **Step 3: Commit**

```bash
git add public/manifest.webmanifest app/layout.tsx
git -c commit.gpgsign=false commit -m "feat(pwa): add web manifest + viewport theme"
```

---

## Task 3: PWA icon generation script

**Files:**
- Create: `scripts/gen-pwa-icons.mjs`
- Modify: `package.json`
- Create: `public/icons/icon-192.png`, `icon-512.png`, `icon-maskable-192.png`, `icon-maskable-512.png`, `apple-touch-icon.png`

- [ ] **Step 1: Add `sharp` and script**

Run: `npm install --save-dev sharp`
Expected: `sharp` added to devDependencies.

- [ ] **Step 2: Add `icons` script to `package.json`**

Add inside the `scripts` block (between `start` and `lint`):

```json
"icons": "node scripts/gen-pwa-icons.mjs",
```

- [ ] **Step 3: Write `scripts/gen-pwa-icons.mjs`**

```javascript
import sharp from 'sharp';
import { readFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const SVG = readFileSync(resolve(ROOT, 'public/assets/turtle-logo.svg'));
const OUT = resolve(ROOT, 'public/icons');
mkdirSync(OUT, { recursive: true });

const PAPER = '#FAFBF6';
const GREEN = '#74BB01';

async function render({ size, logoFraction, bg, file }) {
  const logoSize = Math.round(size * logoFraction);
  const logo = await sharp(SVG, { density: 600 })
    .resize(logoSize, logoSize, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();
  const offset = Math.round((size - logoSize) / 2);
  await sharp({
    create: { width: size, height: size, channels: 4, background: bg },
  })
    .composite([{ input: logo, top: offset, left: offset }])
    .png()
    .toFile(resolve(OUT, file));
  console.log('wrote', file);
}

await render({ size: 192, logoFraction: 0.78, bg: PAPER, file: 'icon-192.png' });
await render({ size: 512, logoFraction: 0.78, bg: PAPER, file: 'icon-512.png' });
await render({ size: 192, logoFraction: 0.6,  bg: GREEN, file: 'icon-maskable-192.png' });
await render({ size: 512, logoFraction: 0.6,  bg: GREEN, file: 'icon-maskable-512.png' });
await render({ size: 180, logoFraction: 0.78, bg: PAPER, file: 'apple-touch-icon.png' });
```

- [ ] **Step 4: Run the script**

Run: `npm run icons`
Expected: 5 PNGs land in `public/icons/`. Console prints filenames.

- [ ] **Step 5: Verify PNGs**

Run: `ls -la public/icons/`
Expected: 5 files present with non-zero sizes.

- [ ] **Step 6: Commit**

```bash
git add scripts/gen-pwa-icons.mjs package.json package-lock.json public/icons/
git -c commit.gpgsign=false commit -m "feat(pwa): generate manifest icons from turtle logo"
```

---

## Task 4: BottomTabBar mobile component

**Files:**
- Create: `components/BottomTabBar.tsx`

- [ ] **Step 1: Write `components/BottomTabBar.tsx`**

```typescript
'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const TABS = [
  {
    href: '/',
    label: 'Bảng xếp hạng',
    match: (p: string) => p === '/' || p.startsWith('/dia-thu'),
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>
    ),
  },
  {
    href: '/tran-dau',
    label: 'Trận đấu',
    match: (p: string) => p.startsWith('/tran-dau'),
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
    ),
  },
];

export default function BottomTabBar() {
  const path = usePathname();
  if (path.startsWith('/admin')) return null;
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-30 grid grid-cols-2 gap-1 border-t-2 border-ink-900 bg-paper px-2 pt-2 pb-3 md:hidden">
      {TABS.map(t => {
        const active = t.match(path);
        return (
          <Link
            key={t.href}
            href={t.href}
            className={`flex flex-col items-center gap-1 rounded-lg border-2 py-2 ${active ? 'border-ink-900 bg-green-500 text-white shadow-[0_2px_0_var(--color-ink-900)]' : 'border-transparent text-ink-500'}`}
          >
            {t.icon}
            <span className="font-sans text-[10px] font-extrabold uppercase tracking-wider">{t.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
```

- [ ] **Step 2: Build + verify**

Run: `npx tsc --noEmit && npm run build`
Expected: 0 errors, 14 routes compiled.

- [ ] **Step 3: Commit**

```bash
git add components/BottomTabBar.tsx
git -c commit.gpgsign=false commit -m "feat(mobile): add bottom tab bar for public nav"
```

---

## Task 5: ui/tokens.tsx — Tailwind migration

**Files:**
- Modify: `components/ui/tokens.tsx`

- [ ] **Step 1: Replace `components/ui/tokens.tsx` with**

```typescript
import React from 'react';

export function RankChip({ rank }: { rank: number }) {
  const cls =
    rank === 1 ? 'bg-yellow-500 text-ink-900 border-ink-900 shadow-[0_2px_0_var(--color-ink-900)]' :
    rank === 2 ? 'bg-white text-ink-900 border-ink-900 shadow-[0_2px_0_var(--color-ink-900)]' :
    rank === 3 ? 'bg-ink-900 text-white border-ink-900 shadow-[0_2px_0_var(--color-ink-900)]' :
                 'bg-green-100 text-ink-700 border-ink-300 shadow-[0_2px_0_var(--color-ink-300)]';
  return (
    <span className={`inline-flex h-8 w-8 items-center justify-center rounded-full border-2 font-num text-[15px] font-black italic tabular-nums ${cls}`}>
      {rank}
    </span>
  );
}

export function WLDChip({ kind, label }: { kind: 'W' | 'L' | 'D'; label: string }) {
  const cls =
    kind === 'W' ? 'bg-green-500 text-white' :
    kind === 'L' ? 'bg-red-500 text-white' :
                   'bg-yellow-500 text-ink-900';
  return (
    <span className={`inline-flex h-[22px] min-w-[22px] items-center justify-center rounded border-2 border-ink-900 px-1.5 font-sans text-[11px] font-black ${cls}`}>
      {label}
    </span>
  );
}

export function Eyebrow({ children, color }: { children: React.ReactNode; color?: string }) {
  return (
    <div className="font-sans text-[11px] font-extrabold uppercase tracking-wider" style={color ? { color } : { color: 'var(--color-green-700)' }}>
      {children}
    </div>
  );
}

export function TeamDot({ team, size = 14 }: { team: 'green' | 'red'; size?: number }) {
  return (
    <span
      className={`inline-block shrink-0 rounded-full border-[1.5px] border-ink-900 ${team === 'green' ? 'bg-green-500' : 'bg-red-500'}`}
      style={{ width: size, height: size }}
    />
  );
}

export function ScoreFormula() {
  const Token = ({ children, kind }: { children: React.ReactNode; kind: 'pos' | 'neg' | 'neutral' }) => {
    const cls = kind === 'pos' ? 'bg-green-100 text-green-700' : kind === 'neg' ? 'bg-red-100 text-red-600' : 'bg-ink-100 text-ink-700';
    return <span className={`inline-flex items-center rounded px-2 py-0.5 font-num text-xs font-extrabold ${cls}`}>{children}</span>;
  };
  const Sym = ({ children }: { children: React.ReactNode }) => (
    <span className="px-0.5 font-num text-[13px] font-extrabold text-ink-700">{children}</span>
  );
  return (
    <div className="flex min-w-[280px] flex-col gap-2.5">
      <div>
        <div className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-500">CÔNG THỨC TÍNH ĐIỂM</div>
        <div className="mt-2 flex flex-wrap items-center gap-x-1 gap-y-1.5">
          <Token kind="pos">PD</Token><Sym>÷</Sym><Sym>2</Sym>
          <Sym>+</Sym><Token kind="pos">A</Token>
          <Sym>+</Sym><Token kind="pos">G</Token>
          <Sym>+</Sym><Token kind="pos">B</Token>
          <Sym>−</Sym><Token kind="neg">(T+D)</Token><Sym>÷</Sym><Sym>2</Sym>
          <Sym>−</Sym><Token kind="neg">STL</Token>
        </div>
      </div>
      <div className="font-sans text-xs leading-relaxed text-ink-500">
        <strong className="text-ink-900">PD</strong> = tổng (điểm đội − điểm đối thủ) qua các trận đã đấu.<br/>
        <strong className="text-ink-900">B</strong> = blocks (chặn chuyền). <strong className="text-ink-900">D</strong> = drops (rơi đĩa khi bắt).
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Verify build**

Run: `npx tsc --noEmit && npm run build`
Expected: 0 errors.

- [ ] **Step 3: Commit**

```bash
git add components/ui/tokens.tsx
git -c commit.gpgsign=false commit -m "style(tokens): migrate ui/tokens to Tailwind"
```

---

## Task 6: NavBar — Tailwind + mobile collapse

**Files:**
- Modify: `components/NavBar.tsx`

- [ ] **Step 1: Replace `components/NavBar.tsx` with**

```typescript
'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Image from 'next/image';

type Props = {
  season: string;
  nextGame?: string | null;
};

export default function NavBar({ season, nextGame }: Props) {
  const path = usePathname();

  const tabs = [
    { href: '/',        label: 'Bảng xếp hạng' },
    { href: '/tran-dau', label: 'Trận đấu' },
  ];

  return (
    <header className="sticky top-0 z-10 flex h-[68px] items-center gap-6 border-b border-ink-200 bg-paper px-4 md:px-6">
      <div className="flex items-center gap-2.5">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-ink-900 bg-green-500 shadow-[0_2px_0_var(--color-ink-900)]">
          <Image src="/assets/turtle-logo.svg" width={28} height={28} alt="HUC" />
        </div>
        <div className="flex flex-col leading-none">
          <span className="font-display text-lg font-black italic tracking-tight text-ink-900">
            HUC<span className="text-green-500">.</span>5v5
          </span>
          <span className="mt-0.5 font-sans text-[9px] font-bold uppercase tracking-widest text-ink-500">
            HAT LEAGUE · {season}
          </span>
        </div>
      </div>

      <nav className="ml-6 hidden gap-1 md:flex">
        {tabs.map(t => {
          const active = t.href === '/' ? path === '/' : path.startsWith(t.href);
          return (
            <Link
              key={t.href}
              href={t.href}
              className={`inline-block rounded-full border-2 px-3.5 py-2 font-sans text-[13px] font-bold tracking-tight no-underline ${active ? 'border-ink-900 bg-white text-ink-900 shadow-[0_2px_0_var(--color-ink-900)]' : 'border-transparent text-ink-500'}`}
            >
              {t.label}
            </Link>
          );
        })}
      </nav>

      {nextGame && (
        <div className="ml-auto hidden items-center gap-2.5 md:flex">
          <span className="font-sans text-xs font-bold text-ink-500">
            Trận tới: <strong className="text-ink-900">{nextGame}</strong>
          </span>
        </div>
      )}
    </header>
  );
}
```

- [ ] **Step 2: Verify build**

Run: `npx tsc --noEmit && npm run build`
Expected: 0 errors.

- [ ] **Step 3: Commit**

```bash
git add components/NavBar.tsx
git -c commit.gpgsign=false commit -m "feat(mobile): collapse NavBar tabs on mobile"
```

---

## Task 7: Footer — Tailwind + mobile stack

**Files:**
- Modify: `components/Footer.tsx`

- [ ] **Step 1: Replace `components/Footer.tsx` with**

```typescript
import Image from 'next/image';

export default function Footer() {
  const socials = [
    { id: 'facebook', label: 'Facebook', href: '#', icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/></svg>
    )},
    { id: 'youtube', label: 'YouTube', href: '#', icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z"/><polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02"/></svg>
    )},
  ];

  return (
    <footer className="mt-8 border-t border-ink-200 bg-paper">
      <div className="mx-auto flex max-w-[1240px] flex-col items-start gap-4 px-4 py-5 md:flex-row md:flex-wrap md:items-center md:justify-between md:gap-6 md:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-ink-900 bg-green-500">
            <Image src="/assets/turtle-logo.svg" width={22} height={22} alt="" />
          </div>
          <div className="flex flex-col leading-tight">
            <span className="font-display text-sm font-black italic tracking-tight text-ink-900">HUC<span className="text-green-500">.</span>5v5</span>
            <span className="font-sans text-[11px] font-medium text-ink-500">Hanoi Ultimate Club · Mini Hat League</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="mr-1 font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-500">Theo dõi</span>
          {socials.map(s => (
            <a key={s.id} href={s.href} target="_blank" rel="noopener noreferrer" aria-label={s.label} className="huc-social inline-flex items-center gap-1.5 rounded-full border-2 border-ink-900 bg-white px-3 py-1.5 pl-2.5 font-sans text-xs font-bold text-ink-900 no-underline shadow-[0_2px_0_var(--color-ink-900)]">
              {s.icon}{s.label}
            </a>
          ))}
        </div>
      </div>
      <div className="mx-auto flex max-w-[1240px] flex-col items-start gap-1 border-t border-dashed border-ink-200 px-4 pt-2.5 pb-5 font-sans text-[11px] font-medium text-ink-500 md:flex-row md:justify-between md:px-6">
        <span>© 2026 Hanoi Ultimate Club</span>
        <span>Làm bằng ♥ tại Hà Nội</span>
      </div>
    </footer>
  );
}
```

- [ ] **Step 2: Verify build**

Run: `npx tsc --noEmit && npm run build`
Expected: 0 errors.

- [ ] **Step 3: Commit**

```bash
git add components/Footer.tsx
git -c commit.gpgsign=false commit -m "feat(mobile): stack footer columns on mobile"
```

---

## Task 8: MatchdayCard — Tailwind + responsive padding

**Files:**
- Modify: `components/MatchdayCard.tsx`

- [ ] **Step 1: Replace `components/MatchdayCard.tsx` with**

```typescript
type MatchSummary = {
  id: number;
  match_number: number;
  green_score: number | null;
  red_score: number | null;
  status: 'upcoming' | 'completed' | 'cancelled';
  mvp_name: string | null;
};

type MatchdaySummary = {
  id: number;
  round_number: number;
  date: string;
  status: 'upcoming' | 'completed' | 'postponed' | 'cancelled';
  matches: MatchSummary[];
};

export default function MatchdayCard({ matchday }: { matchday: MatchdaySummary }) {
  const isCompleted = matchday.status === 'completed';
  const label = labelForStatus(matchday.status);

  return (
    <article className="flex flex-col gap-3 rounded-xl border border-ink-200 bg-white p-4 shadow-[0_4px_0_var(--color-ink-900)] md:p-5">
      <div className="flex items-center justify-between">
        <div className="font-sans text-[11px] font-extrabold uppercase tracking-wider text-green-700">
          VÒNG {matchday.round_number} · {matchday.date.toUpperCase()}
        </div>
        <span className="rounded border-[1.5px] border-ink-300 px-2 py-0.5 font-sans text-[9px] font-extrabold uppercase tracking-wider text-ink-500">
          {label}
        </span>
      </div>

      {matchday.matches.map(m => <MatchRow key={m.id} match={m} />)}

      {isCompleted && (
        <div className="flex flex-col gap-1.5 border-t border-dashed border-ink-200 pt-2">
          {matchday.matches.filter(m => m.status === 'completed' && m.mvp_name).map(m => (
            <div key={m.id} className="flex items-center gap-2.5">
              <span className="rounded bg-ink-900 px-2 py-0.5 font-sans text-[10px] font-black tracking-wider text-yellow-500">★ MVP T{m.match_number}</span>
              <span className="font-sans text-[13px] font-bold text-ink-900">{m.mvp_name}</span>
            </div>
          ))}
        </div>
      )}
    </article>
  );
}

function MatchRow({ match }: { match: MatchSummary }) {
  if (match.status !== 'completed' || match.green_score === null || match.red_score === null) {
    return (
      <div className={`flex items-center gap-2.5 ${match.status === 'cancelled' ? 'opacity-40' : ''}`}>
        <span className="font-sans text-[10px] font-extrabold tracking-wider text-ink-500">T{match.match_number}</span>
        <span className="h-[22px] w-[22px] rounded-full border-2 border-ink-900 bg-green-500" />
        <span className="font-display text-lg font-black italic text-ink-500">vs</span>
        <span className="h-[22px] w-[22px] rounded-full border-2 border-ink-900 bg-red-500" />
      </div>
    );
  }
  const greenWon = match.green_score > match.red_score;
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="font-sans text-[10px] font-extrabold tracking-wider text-ink-500">T{match.match_number}</span>
      <span className={`h-7 w-7 rounded-full border-2 border-ink-900 bg-green-500 ${greenWon ? '' : 'opacity-40'}`} />
      <span className="flex items-baseline gap-1 font-num text-[22px] font-black italic leading-none tabular-nums">
        <span className={greenWon ? 'text-ink-900' : 'text-ink-500'}>{match.green_score}</span>
        <span className="text-base font-bold not-italic text-ink-300">–</span>
        <span className={!greenWon ? 'text-ink-900' : 'text-ink-500'}>{match.red_score}</span>
      </span>
      <span className={`h-7 w-7 rounded-full border-2 border-ink-900 bg-red-500 ${!greenWon ? '' : 'opacity-40'}`} />
    </div>
  );
}

function labelForStatus(s: string): string {
  switch (s) {
    case 'completed': return 'KẾT THÚC';
    case 'upcoming':  return 'SẮP TỚI';
    case 'postponed': return 'HOÃN';
    case 'cancelled': return 'HỦY';
    default: return s.toUpperCase();
  }
}
```

- [ ] **Step 2: Verify build**

Run: `npx tsc --noEmit && npm run build`
Expected: 0 errors.

- [ ] **Step 3: Commit**

```bash
git add components/MatchdayCard.tsx
git -c commit.gpgsign=false commit -m "style(matchday-card): migrate to Tailwind with responsive padding"
```

---

## Task 9: MatchOverview — Tailwind + stack teams on mobile

**Files:**
- Modify: `components/MatchOverview.tsx`

- [ ] **Step 1: Replace `components/MatchOverview.tsx` with**

```typescript
import { computeMatchScore, formatScore } from '@/lib/scoring';
import { deriveMatchMvp, type MatchPlayerRow } from '@/lib/mvp';

type RosterEntry = {
  player_id: string;
  name: string;
  gender: 'male' | 'female';
  role: string;
  number: number | null;
  team: 'green' | 'red';
  g: number; a: number; b: number; ta: number; d: number; stl: number; pp: number;
};

type Props = {
  matchday: { round_number: number; date: string; venue: string };
  match: { id: number; match_number: number; green_score: number | null; red_score: number | null; status: string };
  roster: RosterEntry[];
};

export default function MatchOverview({ matchday, match, roster }: Props) {
  const gs = match.green_score ?? 0;
  const rs = match.red_score ?? 0;
  const greenWon = match.status === 'completed' && gs > rs;
  const redWon   = match.status === 'completed' && rs > gs;

  const mvp = match.status === 'completed'
    ? deriveMatchMvp(
        roster.map(r => ({
          player_id: r.player_id, gender: r.gender, team: r.team,
          g: r.g, a: r.a, b: r.b, ta: r.ta, d: r.d, stl: r.stl, pp: r.pp,
        })) as MatchPlayerRow[],
        gs, rs,
      )
    : null;

  return (
    <div className="flex flex-col gap-4">
      <header className="rounded-2xl border-2 border-ink-900 bg-white p-5 shadow-[0_4px_0_var(--color-ink-900)] md:p-6">
        <div className="font-sans text-[11px] font-extrabold uppercase tracking-wider text-ink-500">
          VÒNG {matchday.round_number} · TRẬN {match.match_number} · {matchday.date}
        </div>
        <div className="mt-1.5 flex items-baseline gap-4 md:gap-5">
          <ScoreBadge color="bg-green-500" win={greenWon} value={match.status === 'completed' ? gs : null} />
          <span className="font-display text-2xl font-black italic text-ink-500">vs</span>
          <ScoreBadge color="bg-red-500" win={redWon} value={match.status === 'completed' ? rs : null} />
        </div>
        <div className="mt-2 font-sans text-xs font-medium text-ink-500">{matchday.venue}</div>
        {mvp && (
          <div className="mt-3 flex items-center gap-2.5">
            <span className="rounded bg-ink-900 px-2 py-0.5 font-sans text-[10px] font-black tracking-wider text-yellow-500">★ MVP</span>
            <span className="font-sans text-sm font-extrabold text-ink-900">
              {roster.find(r => r.player_id === mvp.player_id)?.name}
            </span>
          </div>
        )}
      </header>

      <div className="flex flex-col gap-4 md:flex-row">
        <div className="md:flex-1">
          <TeamTable label="GREEN" bg="bg-green-500" textColor="text-ink-900" roster={roster.filter(r => r.team === 'green')} matchScores={{ team: gs, opp: rs }} mvpId={mvp?.player_id ?? null} />
        </div>
        <div className="md:flex-1">
          <TeamTable label="RED"   bg="bg-red-500"   textColor="text-white"   roster={roster.filter(r => r.team === 'red')}   matchScores={{ team: rs, opp: gs }} mvpId={mvp?.player_id ?? null} />
        </div>
      </div>
    </div>
  );
}

function ScoreBadge({ color, win, value }: { color: string; win: boolean; value: number | null }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className={`h-8 w-8 rounded-full border-2 border-ink-900 ${color} ${value !== null && !win ? 'opacity-50' : ''}`} />
      <span className={`font-num text-4xl font-black italic tabular-nums ${value !== null && win ? 'text-ink-900' : 'text-ink-500'}`}>
        {value ?? '—'}
      </span>
    </div>
  );
}

function TeamTable({ label, bg, textColor, roster, matchScores, mvpId }: {
  label: string; bg: string; textColor: string;
  roster: RosterEntry[]; matchScores: { team: number; opp: number }; mvpId: string | null;
}) {
  const enriched = roster.map(r => ({
    ...r,
    score: computeMatchScore({
      g: r.g, a: r.a, b: r.b, ta: r.ta, d: r.d, stl: r.stl,
      team_score: matchScores.team, opp_score: matchScores.opp,
    }),
  }));
  enriched.sort((a, b) => b.score - a.score);

  return (
    <div className="overflow-hidden rounded-2xl border border-ink-200 bg-white shadow-[0_4px_0_var(--color-ink-900)]">
      <div className={`flex items-center gap-2.5 border-b-2 border-ink-900 px-4 py-2.5 ${bg}`}>
        <span className="h-3.5 w-3.5 rounded-full border-2 border-ink-900 bg-white" />
        <span className={`font-sans text-[11px] font-extrabold tracking-wider ${textColor}`}>{label}</span>
      </div>
      <div className="overflow-x-auto">
        <div className="min-w-[480px]">
          <div className="grid items-center gap-1.5 border-b border-ink-200 bg-green-050 px-4 py-2.5 font-sans text-[9px] font-extrabold uppercase tracking-wider text-ink-500" style={{ gridTemplateColumns: '20px minmax(0,1fr) 60px 30px 30px 30px 30px 30px 30px 30px' }}>
            <div/>
            <div>Đĩa thủ</div>
            <div className="text-right">Điểm</div>
            <div className="text-right">G</div>
            <div className="text-right">A</div>
            <div className="text-right">B</div>
            <div className="text-right">TA</div>
            <div className="text-right">D</div>
            <div className="text-right">STL</div>
            <div className="text-right">PP</div>
          </div>
          {enriched.map(r => (
            <div key={r.player_id} className={`grid items-center gap-1.5 border-b border-ink-100 px-4 py-2.5 ${r.player_id === mvpId ? 'bg-yellow-100' : 'bg-white'}`} style={{ gridTemplateColumns: '20px minmax(0,1fr) 60px 30px 30px 30px 30px 30px 30px 30px' }}>
              <span className="font-sans text-[11px] font-black text-ink-900">{r.player_id === mvpId ? '★' : ''}</span>
              <span className="font-sans text-[13px] font-bold text-ink-900">{r.name}</span>
              <span className="text-right font-num text-[15px] font-black italic tabular-nums text-green-700">{formatScore(r.score)}</span>
              {(['g','a','b','ta','d','stl','pp'] as const).map(k => (
                <span key={k} className="text-right font-num text-[13px] font-bold tabular-nums text-ink-700">{r[k]}</span>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Verify build**

Run: `npx tsc --noEmit && npm run build`
Expected: 0 errors.

- [ ] **Step 3: Commit**

```bash
git add components/MatchOverview.tsx
git -c commit.gpgsign=false commit -m "feat(mobile): stack match team panels on mobile"
```

---

## Task 10: PlayerProfile — Tailwind + responsive grids

**Files:**
- Modify: `components/PlayerProfile.tsx`

- [ ] **Step 1: Replace `components/PlayerProfile.tsx` with**

```typescript
'use client';

import Link from 'next/link';
import { Eyebrow, WLDChip } from './ui/tokens';
import { computeScore, computeMatchScore, formatScore } from '@/lib/scoring';

type SeasonTotals = { name: string; role: string; matches_played: number; g: number; a: number; b: number; ta: number; d: number; stl: number; pp: number; pd: number; apps_green: number; apps_red: number; };
type MatchLog = { match_id: number; round_number: number; match_number: number; date: string; team: 'green' | 'red'; green_score: number | null; red_score: number | null; g: number; a: number; b: number; ta: number; d: number; stl: number; pp: number; };

export default function PlayerProfile({ totals, log }: { totals: SeasonTotals; log: MatchLog[] }) {
  const score = computeScore(totals);
  const perGame = (n: number) => (n / Math.max(totals.matches_played, 1)).toFixed(1);

  const points = log.map(g => g.g + g.a);
  const maxPt = Math.max(...points, 1);

  return (
    <div className="flex flex-col gap-6">
      <Link href="/" className="inline-flex items-center gap-2 self-start rounded-full border-2 border-ink-900 bg-white px-3 py-1.5 pl-2 font-sans text-xs font-bold text-ink-900 no-underline shadow-[0_2px_0_var(--color-ink-900)]">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
        Quay lại
      </Link>

      <section className="grid items-center gap-5 rounded-2xl border-2 border-ink-900 bg-green-500 p-6 shadow-[0_4px_0_var(--color-ink-900)] md:grid-cols-[1fr_auto] md:gap-7 md:p-8">
        <div className="flex min-w-0 flex-col gap-2">
          <Eyebrow color="var(--color-ink-900)">HỒ SƠ ĐĨA THỦ · {totals.role}</Eyebrow>
          <h1 className="m-0 font-display font-black italic leading-[0.95] tracking-tight text-ink-900" style={{ fontSize: 'clamp(32px, 5vw, 52px)' }}>{totals.name}</h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <AppearanceBadge green={totals.apps_green} red={totals.apps_red} />
          </div>
        </div>
        <div className="flex flex-col items-start gap-1 md:items-end md:text-right">
          <span className="font-num text-[60px] font-black italic leading-[0.85] tracking-tight tabular-nums text-ink-900 md:text-[80px]">{formatScore(score)}</span>
          <span className="font-sans text-[10px] font-extrabold tracking-wider text-ink-900">ĐIỂM · MÙA</span>
          <span className="font-sans text-[11px] font-bold text-ink-900 opacity-70">{totals.matches_played} trận đã đấu</span>
        </div>
      </section>

      <section>
        <div className="mb-3 flex flex-wrap items-baseline gap-3">
          <h2 className="m-0 font-display text-2xl font-black italic tracking-tight md:text-3xl">Cả mùa.</h2>
          <span className="font-sans text-[13px] font-semibold text-ink-500">
            Trung bình {perGame(totals.g)} G · {perGame(totals.a)} A · {perGame(totals.ta)} TA mỗi trận
          </span>
        </div>
        <div className="grid grid-cols-2 gap-3 rounded-xl border border-ink-200 bg-white p-5 shadow-[0_4px_0_var(--color-ink-900)] md:grid-cols-6 md:p-6">
          <SeasonTile label="Goals"   value={totals.g} accent="text-green-700" />
          <SeasonTile label="Assists" value={totals.a} />
          <SeasonTile label="Blocks"  value={totals.b} />
          <SeasonTile label="Drops"   value={totals.d} accent={totals.d > 6 ? 'text-red-500' : undefined} />
          <SeasonTile label="TA"      value={totals.ta} accent={totals.ta > 8 ? 'text-red-500' : undefined} />
          <SeasonTile label="Stalled" value={totals.stl} accent={totals.stl > 2 ? 'text-red-500' : undefined} />
        </div>
      </section>

      {log.length > 0 && (
        <section className="rounded-xl border border-ink-200 bg-white p-5 shadow-[0_4px_0_var(--color-ink-900)] md:p-6">
          <div className="mb-3.5">
            <Eyebrow>GOALS + ASSISTS PER VÒNG</Eyebrow>
            <div className="mt-1 font-sans text-[13px] font-semibold text-ink-500">
              Đỉnh cao: vòng {log.indexOf(log.find(g => (g.g + g.a) === maxPt)!) + 1} · {maxPt} điểm trực tiếp
            </div>
          </div>
          <Sparkline log={log} maxPt={maxPt} />
        </section>
      )}

      <section>
        <div className="mb-3.5 flex flex-wrap items-baseline gap-3">
          <h2 className="m-0 font-display text-2xl font-black italic tracking-tight md:text-3xl">
            Lịch sử trận<span className="text-green-500">.</span>
          </h2>
          <span className="font-sans text-[13px] font-semibold text-ink-500">{log.length} trận · mới nhất trước</span>
        </div>
        <div className="flex flex-col gap-3">
          {[...log].reverse().map((g, i) => <GameHistoryCard key={i} g={g} />)}
        </div>
      </section>
    </div>
  );
}

function AppearanceBadge({ green, red }: { green: number; red: number }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full border-2 border-ink-900 bg-white px-2.5 py-1 pl-1.5 font-sans text-[11px] font-extrabold tracking-tight text-ink-900">
      <span className="inline-flex items-center gap-1">
        <span className="h-2.5 w-2.5 rounded-full border-[1.5px] border-ink-900 bg-green-500" />
        {green}×
      </span>
      <span className="text-ink-300">·</span>
      <span className="inline-flex items-center gap-1">
        <span className="h-2.5 w-2.5 rounded-full border-[1.5px] border-ink-900 bg-red-500" />
        {red}×
      </span>
    </span>
  );
}

function SeasonTile({ label, value, accent }: { label: string; value: number; accent?: string }) {
  return (
    <div className="flex flex-col gap-1.5 border-l border-ink-100 pl-3.5">
      <span className={`font-num text-3xl font-black italic leading-none tracking-tight tabular-nums md:text-4xl ${accent || 'text-ink-900'}`}>{value}</span>
      <span className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-500">{label}</span>
    </div>
  );
}

function Sparkline({ log, maxPt }: { log: MatchLog[]; maxPt: number }) {
  const W = 800, H = 110, padX = 14, padY = 12;
  const w = W - padX * 2, h = H - padY * 2;
  const pts = log.map((g, i) => ({
    x: padX + (log.length === 1 ? w / 2 : (i / (log.length - 1)) * w),
    y: padY + h - ((g.g + g.a) / maxPt) * h,
    val: g.g + g.a, md: g.round_number,
  }));
  const d = pts.map((p, i) => (i === 0 ? `M ${p.x} ${p.y}` : `L ${p.x} ${p.y}`)).join(' ');
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full">
      <line x1={padX} x2={W - padX} y1={H - padY} y2={H - padY} stroke="var(--color-ink-200)" strokeWidth="1" />
      <path d={`${d} L ${pts[pts.length - 1].x} ${H - padY} L ${pts[0].x} ${H - padY} Z`} fill="rgba(116,187,1,0.18)" />
      <path d={d} fill="none" stroke="var(--color-green-700)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      {pts.map((pt, i) => (
        <g key={i}>
          <circle cx={pt.x} cy={pt.y} r="6" fill="#fff" stroke="var(--color-ink-900)" strokeWidth="2" />
          <text x={pt.x} y={pt.y - 12} textAnchor="middle" style={{ fontFamily: 'var(--font-num)', fontWeight: 800, fontSize: 13 } as React.CSSProperties} fill="var(--color-ink-900)">{pt.val}</text>
          <text x={pt.x} y={H} textAnchor="middle" style={{ fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: 10 } as React.CSSProperties} fill="var(--color-ink-500)">V{pt.md}</text>
        </g>
      ))}
    </svg>
  );
}

function GameHistoryCard({ g }: { g: MatchLog }) {
  const teamBg = g.team === 'green' ? 'bg-green-500' : 'bg-red-500';
  const oppBg  = g.team === 'green' ? 'bg-red-500'   : 'bg-green-500';
  const myScore   = (g.team === 'green' ? g.green_score : g.red_score) ?? 0;
  const oppScore  = (g.team === 'green' ? g.red_score   : g.green_score) ?? 0;
  const result    = myScore > oppScore ? 'W' : myScore === oppScore ? 'D' : 'L';
  const label     = result === 'W' ? 'THẮNG' : result === 'L' ? 'THUA' : 'HÒA';
  const gameScore = computeMatchScore({
    g: g.g, a: g.a, b: g.b, ta: g.ta, d: g.d, stl: g.stl,
    team_score: g.team === 'green' ? (g.green_score ?? 0) : (g.red_score ?? 0),
    opp_score:  g.team === 'green' ? (g.red_score ?? 0)   : (g.green_score ?? 0),
  });
  const stats = [
    { label: 'G', v: g.g, accent: 'text-green-700' },
    { label: 'A', v: g.a, accent: undefined },
    { label: 'B', v: g.b, accent: undefined },
    { label: 'D', v: g.d, accent: g.d > 1 ? 'text-red-500' : undefined },
    { label: 'TA', v: g.ta, accent: g.ta > 2 ? 'text-red-500' : undefined },
    { label: 'STL', v: g.stl, accent: g.stl > 0 ? 'text-red-500' : undefined },
  ];
  return (
    <article className="overflow-hidden rounded-xl border border-ink-200 bg-white shadow-[0_4px_0_var(--color-ink-900)]">
      <div className={`grid items-center gap-3 border-b-2 border-ink-900 px-4 py-3 md:px-5 ${teamBg}`} style={{ gridTemplateColumns: 'auto 1fr auto' }}>
        <span className="rounded bg-ink-900 px-2 py-1 font-sans text-[11px] font-black tracking-wider text-white">VÒNG {g.round_number} · T{g.match_number}</span>
        <div className="flex items-center gap-2 text-ink-900 md:gap-3">
          <span className={`h-5 w-5 shrink-0 rounded-full border-2 border-ink-900 shadow-[0_2px_0_var(--color-ink-900)] ${teamBg}`} />
          <span className="font-display text-base font-black italic tracking-tight">vs</span>
          <span className={`h-5 w-5 shrink-0 rounded-full border-2 border-ink-900 shadow-[0_2px_0_var(--color-ink-900)] ${oppBg}`} />
          <span className="font-num text-sm font-extrabold tabular-nums">{myScore}–{oppScore}</span>
        </div>
        <div className="flex items-center gap-2">
          <WLDChip kind={result} label={label} />
        </div>
      </div>
      <div className="grid px-4 py-3 md:px-5" style={{ gridTemplateColumns: '90px 1fr' }}>
        <div className="flex flex-col items-start gap-1 border-r border-ink-100 pr-3">
          <span className={`font-num text-3xl font-black italic leading-none tracking-tight tabular-nums md:text-4xl ${gameScore >= 0 ? 'text-green-700' : 'text-red-500'}`}>{formatScore(gameScore)}</span>
          <span className="font-sans text-[10px] font-extrabold tracking-wider text-ink-500">ĐIỂM</span>
        </div>
        <div className="grid grid-cols-6 pl-3">
          {stats.map((s, i) => (
            <div key={i} className={`flex flex-col items-start gap-1 px-1.5 ${i === 0 ? '' : 'border-l border-ink-100'}`}>
              <span className={`font-num text-xl font-black italic leading-none tracking-tight tabular-nums md:text-2xl ${s.accent || 'text-ink-900'}`}>{s.v}</span>
              <span className="font-sans text-[10px] font-extrabold tracking-wider text-ink-500">{s.label}</span>
            </div>
          ))}
        </div>
      </div>
    </article>
  );
}
```

- [ ] **Step 2: Verify build**

Run: `npx tsc --noEmit && npm run build`
Expected: 0 errors.

- [ ] **Step 3: Commit**

```bash
git add components/PlayerProfile.tsx
git -c commit.gpgsign=false commit -m "feat(mobile): responsive player profile grids"
```

---

## Task 11: Leaderboard — Tailwind + sticky cols on mobile

**Files:**
- Modify: `components/Leaderboard.tsx`

- [ ] **Step 1: Replace `components/Leaderboard.tsx` with**

```typescript
'use client';

import { useState } from 'react';
import Link from 'next/link';
import { RankChip, ScoreFormula } from './ui/tokens';
import { formatScore } from '@/lib/scoring';
import { sortLeaderboard, type LeaderboardEntry, type RankedEntry } from '@/lib/leaderboard';

type LeaderboardRow = LeaderboardEntry & { lastRank?: number };

const COLS = [
  { key: 'matches_played', label: 'MP',  name: 'Matches Played', desc: 'Số trận đã ra sân cả mùa.' },
  { key: 'g',   label: 'G',   name: 'Goals',         desc: 'Số lần bắt đĩa trong end zone để ghi điểm.' },
  { key: 'a',   label: 'A',   name: 'Assists',       desc: 'Đường chuyền cuối cho đồng đội ghi goal.' },
  { key: 'b',   label: 'B',   name: 'Blocks',        desc: 'Chặn đứng đường chuyền của đối phương.' },
  { key: 'd',   label: 'D',   name: 'Drops',         desc: 'Để tuột đĩa khi bắt — pha tấn công bị mất.' },
  { key: 'ta',  label: 'TA',  name: 'Throwaways',    desc: 'Chuyền hỏng — đối phương lấy được đĩa.' },
  { key: 'stl', label: 'STL', name: 'Stalled',       desc: 'Bị đếm hết stall count khi đang cầm đĩa.' },
  { key: 'pp',  label: 'PP',  name: 'Points Played', desc: 'Tổng số points đĩa thủ có mặt trên sân cả mùa.' },
] as const;

type ColKey = (typeof COLS)[number]['key'] | 'score';

export default function Leaderboard({ rows, season }: { rows: LeaderboardRow[]; season: string }) {
  const [sortKey, setSortKey] = useState<ColKey>('score');

  const ranked: (RankedEntry & { lastRank?: number })[] = sortLeaderboard(rows).map(r => {
    const orig = rows.find(o => o.player_id === r.player_id);
    return { ...r, lastRank: orig?.lastRank };
  });

  const sorted = sortKey === 'score'
    ? ranked
    : [...ranked].sort((a, b) => (b[sortKey as keyof RankedEntry] as number) - (a[sortKey as keyof RankedEntry] as number));

  const gridCols = '36px 44px minmax(0,1fr) 64px 40px 40px 40px 40px 40px 40px 40px 40px';
  const stickyName = 'sticky left-[80px] z-10 bg-white';
  const stickyRank = 'sticky left-0 z-10 bg-white';
  const stickyDelta = 'sticky left-[36px] z-10 bg-white';

  return (
    <section className="overflow-hidden rounded-2xl border border-ink-200 bg-white shadow-[0_4px_0_var(--color-ink-900)]">
      <div className="flex items-end justify-between gap-4 border-b-2 border-ink-900 bg-green-500 px-5 py-4 md:px-6">
        <div>
          <div className="font-sans text-[11px] font-extrabold uppercase tracking-wider text-ink-900">{season} · HAT LEAGUE</div>
          <h1 className="mt-1 font-display text-3xl font-black italic leading-none tracking-tight text-white md:text-4xl">
            Bảng xếp hạng<span className="text-ink-900">.</span>
          </h1>
        </div>
        <div className="flex shrink-0 gap-2">
          <span className="rounded-full border-2 border-ink-900 bg-white px-3 py-1.5 font-sans text-[11px] font-extrabold uppercase tracking-wider text-ink-900">{rows.length} ĐĨA THỦ</span>
          <span className="hidden rounded-full border-2 border-ink-900 bg-ink-900 px-3 py-1.5 font-sans text-[11px] font-extrabold uppercase tracking-wider text-yellow-500 md:inline">★ MVP RACE</span>
        </div>
      </div>

      <div className="overflow-x-auto">
        <div className="min-w-[800px]">
          <div className="grid items-center gap-2 border-b border-ink-200 bg-green-050 px-5 py-3 font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-500 md:px-6" style={{ gridTemplateColumns: gridCols }}>
            <div className={stickyRank}>#</div>
            <div className={`${stickyDelta} text-center`} title="Mức thay đổi so với vòng trước">±</div>
            <div className={stickyName}>Đĩa thủ</div>
            <ScoreColHeader active={sortKey === 'score'} onClick={() => setSortKey('score')} />
            {COLS.map(c => (
              <ColHeader key={c.key} col={c} active={sortKey === c.key} onClick={() => setSortKey(c.key as ColKey)} />
            ))}
          </div>

          <div>
            {sorted.map((p, i) => {
              const rank = i + 1;
              const delta = p.lastRank !== undefined ? p.lastRank - rank : 0;
              const rowBg = rank <= 3 ? 'bg-green-050' : 'bg-white';
              return (
                <Link key={p.player_id} href={`/dia-thu/${p.player_id}`} className="block no-underline">
                  <div className={`huc-row grid cursor-pointer items-center gap-2 border-b border-ink-100 px-5 py-3.5 md:px-6 ${rowBg}`} style={{ gridTemplateColumns: gridCols }}>
                    <div className={`sticky left-0 z-10 ${rowBg}`}><RankChip rank={rank} /></div>
                    <div className={`sticky left-[36px] z-10 ${rowBg}`}>
                      <RankMovement delta={delta} showDelta={sortKey === 'score' && p.lastRank !== undefined} />
                    </div>
                    <div className={`sticky left-[80px] z-10 flex min-w-0 flex-col gap-0.5 ${rowBg}`}>
                      <span className="truncate font-sans text-sm font-bold tracking-tight text-ink-900">{p.name}</span>
                      <span className="font-sans text-[10px] font-bold uppercase tracking-wider text-ink-500">{p.role}</span>
                    </div>
                    <div className={`text-right font-num text-[22px] font-black italic leading-none tabular-nums ${rank === 1 ? 'text-green-700' : 'text-ink-900'}`}>{formatScore(p.score)}</div>
                    {COLS.map(c => {
                      const v = (p as unknown as Record<string, number>)[c.key] ?? 0;
                      const active = sortKey === c.key;
                      return (
                        <div
                          key={c.key}
                          className={`text-right font-num tabular-nums ${active ? 'text-[17px] font-black italic text-green-700' : 'text-[15px] font-bold text-ink-700'}`}
                        >{v}</div>
                      );
                    })}
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </div>

      <div className="flex flex-col items-start justify-between gap-1 bg-green-050 px-5 py-3.5 font-sans text-xs font-medium text-ink-500 md:flex-row md:items-center md:px-6">
        <span>Dữ liệu cập nhật sau mỗi trận</span>
        <span>Nhấn vào hàng → hồ sơ đĩa thủ</span>
      </div>
    </section>
  );
}

function RankMovement({ delta, showDelta }: { delta: number; showDelta: boolean }) {
  if (!showDelta || delta === 0) return <div className="flex justify-center font-num text-sm font-extrabold text-ink-300">—</div>;
  const climbed = delta > 0;
  const cls = climbed ? 'bg-green-100 text-green-700 border-green-700' : 'bg-red-100 text-red-600 border-red-600';
  const icon = climbed ? '▲' : '▼';
  const title = climbed ? `Lên ${delta} hạng so với vòng trước` : `Tụt ${Math.abs(delta)} hạng so với vòng trước`;
  return (
    <div className="flex justify-center" title={title}>
      <span className={`inline-flex items-center gap-0.5 rounded border px-1.5 py-0.5 font-num text-xs font-black italic ${cls}`}>
        <span className="text-[10px] not-italic">{icon}</span>
        <span>{Math.abs(delta)}</span>
      </span>
    </div>
  );
}

function ScoreColHeader({ active, onClick }: { active: boolean; onClick: () => void }) {
  return (
    <div className="huc-tip relative flex justify-end">
      <button onClick={onClick} className={`inline-flex cursor-pointer items-center gap-1.5 rounded border px-2 py-1 font-sans text-[10px] font-black tracking-wider ${active ? 'border-ink-900 bg-ink-900 text-yellow-500' : 'border-dashed border-ink-500 bg-transparent text-ink-900'}`} style={{ all: 'unset' }}>
        ĐIỂM
        <svg width="10" height="10" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="8" cy="8" r="6.5"/><path d="M8 6.5v.5M8 9v3" strokeLinecap="round"/><circle cx="8" cy="5.2" r="0.8" fill="currentColor"/></svg>
        {active && <span className="text-[9px]">▼</span>}
      </button>
      <div className="huc-tip-content">
        <div className="absolute -top-2 right-5 h-3 w-3 rotate-45 border-l-2 border-t-2 border-ink-900 bg-white" />
        <ScoreFormula />
      </div>
    </div>
  );
}

function ColHeader({ col, active, onClick }: { col: (typeof COLS)[number]; active: boolean; onClick: () => void }) {
  return (
    <div className="huc-tip relative flex justify-end">
      <button onClick={onClick} className={`flex cursor-pointer items-center justify-end gap-1 rounded px-1.5 py-1 text-right font-sans text-[10px] tracking-wider ${active ? 'bg-ink-900 font-black text-yellow-500' : 'bg-transparent font-extrabold text-ink-500'}`} style={{ all: 'unset' }}>
        {col.label}{active && <span className="text-[9px]">▼</span>}
      </button>
      <div className="huc-tip-content">
        <span className="absolute -top-2 right-3.5 h-3 w-3 rotate-45 border-l-2 border-t-2 border-ink-900 bg-white" />
        <div className="font-sans text-[11px] font-black uppercase tracking-wider text-ink-900">{col.name}</div>
        <div className="mt-1 font-sans text-[11px] font-medium leading-snug text-ink-700">{col.desc}</div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Verify build**

Run: `npx tsc --noEmit && npm run build`
Expected: 0 errors.

- [ ] **Step 3: Commit**

```bash
git add components/Leaderboard.tsx
git -c commit.gpgsign=false commit -m "feat(mobile): sticky-column horizontal scroll on leaderboard"
```

---

## Task 12: AdminShell — Tailwind + desktop expansion

**Files:**
- Modify: `components/admin/AdminShell.tsx`

The current shell caps content at 480px even on desktop and pins a bottom nav. Mobile keeps that pattern. Desktop expands to a max-width of 1080px with the same bottom nav (admin is primarily a touch-first surface; keeping bottom nav at desktop matches the existing aesthetic).

- [ ] **Step 1: Replace `components/admin/AdminShell.tsx` with**

```typescript
'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Image from 'next/image';

export function AdminShell({ children, title, back }: { children: React.ReactNode; title?: string; back?: string }) {
  const path = usePathname();

  return (
    <div className="mx-auto flex min-h-screen max-w-[480px] flex-col bg-paper md:max-w-[1080px]">
      <AdminTopBar title={title} back={back} path={path} />
      <div className="flex-1 overflow-y-auto pb-20">
        {children}
      </div>
      <AdminBottomNav path={path} />
    </div>
  );
}

function AdminTopBar({ title, back, path }: { title?: string; back?: string; path: string }) {
  const isLogin = path === '/admin/login';
  if (isLogin) return null;

  return (
    <div className="sticky top-0 z-10 flex items-center gap-3 border-b border-ink-200 bg-paper px-4 pt-5 pb-3.5 md:px-6">
      {back ? (
        <Link href={back} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-ink-900 bg-white text-ink-900 no-underline shadow-[0_2px_0_var(--color-ink-900)]">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
        </Link>
      ) : (
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-ink-900 bg-green-500 shadow-[0_2px_0_var(--color-ink-900)]">
          <Image src="/assets/turtle-logo.svg" width={30} height={30} alt="HUC" />
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col leading-none">
        {!back && <span className="font-display text-[17px] font-black italic tracking-tight text-ink-900">HUC<span className="text-green-500">.</span>5v5</span>}
        <span className={`truncate font-sans ${back ? 'mt-0 text-[15px] font-extrabold tracking-tight text-ink-900' : 'mt-0.5 text-[10px] font-extrabold uppercase tracking-[0.18em] text-ink-500'}`}>
          {title || (back ? '' : 'ADMIN · PORTAL')}
        </span>
      </div>
    </div>
  );
}

const TABS = [
  { href: '/admin/lich-tran', label: 'Lịch',     icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg> },
  { href: '/admin/ket-qua',   label: 'Kết quả',  icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg> },
  { href: '/admin/dia-thu',   label: 'Đĩa thủ',  icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg> },
  { href: '/admin/mua-giai',  label: 'Mùa giải', icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg> },
];

function AdminBottomNav({ path }: { path: string }) {
  if (path === '/admin/login') return null;
  return (
    <div className="fixed bottom-0 left-1/2 z-20 grid w-full max-w-[480px] -translate-x-1/2 grid-cols-4 gap-1 border-t-2 border-ink-900 bg-paper px-2 pt-2.5 pb-5 md:max-w-[1080px]">
      {TABS.map(t => {
        const active = path.startsWith(t.href);
        return (
          <Link key={t.href} href={t.href} className={`flex flex-col items-center gap-1 rounded-lg border-2 py-1.5 no-underline ${active ? 'border-ink-900 bg-green-500 text-white shadow-[0_2px_0_var(--color-ink-900)]' : 'border-transparent text-ink-500'}`}>
            {t.icon}
            <span className={`font-sans text-[10px] font-extrabold uppercase tracking-tight ${active ? 'text-white' : 'text-ink-500'}`}>{t.label}</span>
          </Link>
        );
      })}
    </div>
  );
}

export function AdminButton({ variant = 'primary', children, onClick, icon, fullWidth, size = 'md', type = 'button' }: {
  variant?: 'primary' | 'secondary' | 'ghost' | 'ink' | 'danger';
  children: React.ReactNode;
  onClick?: () => void;
  icon?: React.ReactNode;
  fullWidth?: boolean;
  size?: 'sm' | 'md' | 'lg';
  type?: 'button' | 'submit';
}) {
  const variantCls = {
    primary:   'bg-green-500 text-white border-2 border-ink-900 shadow-[0_2px_0_var(--color-ink-900)]',
    secondary: 'bg-white text-ink-900 border-2 border-ink-900 shadow-[0_2px_0_var(--color-ink-900)]',
    danger:    'bg-red-500 text-white border-2 border-ink-900 shadow-[0_2px_0_var(--color-ink-900)]',
    ink:       'bg-ink-900 text-white border-2 border-ink-900 shadow-[0_2px_0_var(--color-ink-900)]',
    ghost:     'bg-transparent text-ink-900 border-2 border-transparent',
  }[variant];
  const sizeCls = size === 'lg' ? 'px-5 py-3.5 text-[15px]' : size === 'sm' ? 'px-3.5 py-2 text-xs' : 'px-4 py-3 text-sm';
  return (
    <button
      type={type}
      onClick={onClick}
      className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl text-center font-sans font-extrabold tracking-tight ${sizeCls} ${variantCls} ${fullWidth ? 'w-full' : ''}`}
      style={{ all: 'unset' }}
    >
      {icon}{children}
    </button>
  );
}

export function AdminField({ label, hint, value, placeholder, type = 'text', suffix, multiline, name, defaultValue }: {
  label: string; hint?: string; value?: string; placeholder?: string;
  type?: string; suffix?: string; multiline?: boolean; name?: string; defaultValue?: string;
}) {
  return (
    <div className="flex flex-col gap-2">
      <label className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-500">{label}</label>
      <div className={`flex items-center rounded-xl border-2 border-ink-900 bg-white px-3.5 shadow-[0_2px_0_var(--color-ink-900)] ${multiline ? 'min-h-[80px]' : 'min-h-[50px]'}`}>
        {multiline ? (
          <textarea
            name={name}
            defaultValue={defaultValue}
            placeholder={placeholder}
            className="h-20 flex-1 resize-none py-3.5 font-sans text-[15px] font-medium text-ink-900 outline-none"
            style={{ all: 'unset', height: 80 }}
          />
        ) : (
          <input
            name={name}
            type={type}
            defaultValue={defaultValue ?? value}
            placeholder={placeholder}
            className={`flex-1 font-medium text-[15px] tracking-tight text-ink-900 outline-none ${type === 'number' ? 'font-num' : 'font-sans'}`}
            style={{ all: 'unset' }}
          />
        )}
        {suffix && <span className="ml-2 font-sans text-[13px] font-bold uppercase text-ink-500">{suffix}</span>}
      </div>
      {hint && <span className="font-sans text-[11px] font-medium text-ink-500">{hint}</span>}
    </div>
  );
}

export function AdminChip({ children, variant = 'ink' }: { children: React.ReactNode; variant?: 'ink' | 'yellow' | 'green' | 'red' | 'paper' | 'soft' }) {
  const cls = {
    ink:    'bg-ink-900 text-white',
    yellow: 'bg-yellow-500 text-ink-900',
    green:  'bg-green-500 text-white',
    red:    'bg-red-500 text-white',
    paper:  'bg-white text-ink-900',
    soft:   'bg-green-100 text-green-700',
  }[variant];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border-2 border-ink-900 px-2 py-0.5 font-sans text-[9px] font-black uppercase tracking-wider ${cls}`}>{children}</span>
  );
}

export function SectionHead({ eyebrow, title }: { eyebrow?: string; title: string }) {
  return (
    <div className="mb-3.5">
      {eyebrow && <div className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-green-700">{eyebrow}</div>}
      <h2 className="mt-1 m-0 font-display text-2xl font-black italic leading-none tracking-tight text-ink-900">{title}<span className="text-green-500">.</span></h2>
    </div>
  );
}
```

- [ ] **Step 2: Verify build**

Run: `npx tsc --noEmit && npm run build`
Expected: 0 errors.

- [ ] **Step 3: Commit**

```bash
git add components/admin/AdminShell.tsx
git -c commit.gpgsign=false commit -m "feat(admin): widen admin shell on desktop"
```

---

## Task 13: RosterEditor — Tailwind + mobile match tabs

**Files:**
- Modify: `app/admin/lich-tran/[matchdayId]/sua/RosterEditor.tsx`

- [ ] **Step 1: Replace `app/admin/lich-tran/[matchdayId]/sua/RosterEditor.tsx` with**

```typescript
'use client';

import { useState } from 'react';
import { AdminButton } from '@/components/admin/AdminShell';

type Player = { id: string; name: string; gender: 'male' | 'female'; role: string };
type Match  = { id: number; match_number: number; status: string };
type RosterBlock = { match: Match; roster: { player_id: string; team: 'green' | 'red' }[] };

export default function RosterEditor({
  matchday, rosters, allPlayers,
}: {
  matchday: { id: number; round_number: number };
  rosters: RosterBlock[];
  allPlayers: Player[];
}) {
  const [state, setState] = useState<Record<number, Record<string, 'green' | 'red' | 'off'>>>(() => {
    const init: Record<number, Record<string, 'green' | 'red' | 'off'>> = {};
    for (const { match, roster } of rosters) {
      init[match.id] = {};
      for (const p of allPlayers) init[match.id][p.id] = 'off';
      for (const r of roster) init[match.id][r.player_id] = r.team;
    }
    return init;
  });
  const [saving, setSaving] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);

  function setAssignment(matchId: number, playerId: string, team: 'green' | 'red' | 'off') {
    setState(s => ({ ...s, [matchId]: { ...s[matchId], [playerId]: team } }));
  }

  async function save(matchId: number) {
    setSaving(matchId);
    setError('');
    const rows = Object.entries(state[matchId])
      .filter(([, t]) => t !== 'off')
      .map(([player_id, t]) => ({ player_id, team: t as 'green' | 'red' }));
    const res = await fetch(`/api/matches/${matchId}/roster`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rows }),
    });
    if (!res.ok) setError('Không lưu được roster. Có thể trận đã hoàn tất.');
    setSaving(null);
  }

  void matchday;

  return (
    <div className="flex flex-col gap-4">
      {rosters.length > 1 && (
        <div className="flex gap-2 md:hidden">
          {rosters.map(({ match }, i) => (
            <button
              key={match.id}
              type="button"
              onClick={() => setActiveIdx(i)}
              className={`flex-1 cursor-pointer rounded-xl border-2 border-ink-900 px-3 py-2.5 font-sans text-[12px] font-black tracking-wider ${activeIdx === i ? 'bg-ink-900 text-white' : 'bg-white text-ink-900'}`}
              style={{ all: 'unset' }}
            >
              TRẬN {match.match_number}
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-col gap-5 md:flex-row md:gap-4">
        {rosters.map(({ match }, i) => (
          <section
            key={match.id}
            className={`rounded-2xl border-2 border-ink-900 bg-white p-4 shadow-[0_4px_0_var(--color-ink-900)] md:flex-1 md:p-4 ${i === activeIdx ? '' : 'hidden md:block'}`}
          >
            <div className="mb-3 flex items-center justify-between">
              <strong className="font-sans text-sm font-black text-ink-900">TRẬN {match.match_number}</strong>
              <span className="font-sans text-[11px] font-bold text-ink-500">{match.status === 'completed' ? 'ĐÃ KẾT THÚC — khoá roster' : 'CHỌN ĐỘI CHO TỪNG ĐĨA THỦ'}</span>
            </div>
            <div className="flex flex-col gap-1.5">
              {allPlayers.map(p => {
                const cur = state[match.id][p.id];
                return (
                  <div key={p.id} className="grid items-center gap-2 py-1.5" style={{ gridTemplateColumns: '1fr auto auto auto' }}>
                    <span className="font-sans text-[13px] font-bold text-ink-900">{p.name}</span>
                    <TeamButton label="GREEN" tone="green" active={cur === 'green'} disabled={match.status === 'completed'} onClick={() => setAssignment(match.id, p.id, 'green')} />
                    <TeamButton label="RED"   tone="red"   active={cur === 'red'}   disabled={match.status === 'completed'} onClick={() => setAssignment(match.id, p.id, 'red')} />
                    <TeamButton label="OFF"   tone="off"   active={cur === 'off'}   disabled={match.status === 'completed'} onClick={() => setAssignment(match.id, p.id, 'off')} />
                  </div>
                );
              })}
            </div>
            {match.status !== 'completed' && (
              <div className="mt-3">
                <AdminButton fullWidth variant="primary" onClick={() => save(match.id)}>
                  {saving === match.id ? 'Đang lưu…' : `Lưu roster trận ${match.match_number}`}
                </AdminButton>
              </div>
            )}
          </section>
        ))}
      </div>

      {error && <div className="rounded-lg border border-red-500 bg-red-100 px-3.5 py-2.5 font-sans text-[13px] font-bold text-red-600">{error}</div>}
    </div>
  );
}

function TeamButton({ label, tone, active, disabled, onClick }: { label: string; tone: 'green' | 'red' | 'off'; active: boolean; disabled: boolean; onClick: () => void }) {
  const activeBg = tone === 'green' ? 'bg-green-500' : tone === 'red' ? 'bg-red-500' : 'bg-ink-100';
  const activeText = tone === 'red' && active ? 'text-white' : 'text-ink-900';
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`min-h-[44px] min-w-[44px] cursor-pointer rounded-full border-2 border-ink-900 px-3 py-1 font-sans text-[10px] font-black tracking-wider ${active ? `${activeBg} ${activeText}` : 'bg-white text-ink-900'} ${disabled ? 'cursor-not-allowed opacity-50' : ''}`}
      style={{ all: 'unset' }}
    >{label}</button>
  );
}
```

- [ ] **Step 2: Verify build**

Run: `npx tsc --noEmit && npm run build`
Expected: 0 errors.

- [ ] **Step 3: Commit**

```bash
git add app/admin/lich-tran/[matchdayId]/sua/RosterEditor.tsx
git -c commit.gpgsign=false commit -m "feat(admin): mobile match tabs in roster editor"
```

---

## Task 14: UploadForm — Tailwind + responsive

**Files:**
- Modify: `app/admin/ket-qua/UploadForm.tsx`

- [ ] **Step 1: Replace `app/admin/ket-qua/UploadForm.tsx` with**

```typescript
'use client';

import { useState, useRef } from 'react';
import { AdminButton, AdminChip } from '@/components/admin/AdminShell';

type OpenMatch = { id: number; match_number: number; round_number: number; date: string };
type ParsedRow = { name: string; team: 'green' | 'red'; g: number; a: number; b: number; ta: number; d: number; stl: number; pp: number };
type Preview = { match_id: number; green_score: number; red_score: number; rows: ParsedRow[] };

export default function UploadForm({ openMatches }: { openMatches: OpenMatch[] }) {
  const [selectedMatch, setSelectedMatch] = useState<number | ''>(openMatches[0]?.id ?? '');
  const [preview, setPreview] = useState<Preview | null>(null);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  async function handleFile(file: File) {
    if (!selectedMatch) { setError('Chọn trận đấu trước.'); return; }
    setError('');
    const text = await file.text();
    const res = await fetch('/api/upload/parse', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ csv: text, match_id: selectedMatch }),
    });
    if (!res.ok) { setError('Không đọc được file. Kiểm tra định dạng CSV.'); return; }
    setPreview(await res.json());
  }

  async function handleSave() {
    if (!preview) return;
    setSaving(true);
    const res = await fetch('/api/upload/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(preview),
    });
    if (res.ok) setSaved(true);
    else { setError('Lỗi khi lưu kết quả.'); setSaving(false); }
  }

  if (saved) return (
    <div className="px-5 py-10 text-center">
      <div className="font-display text-2xl font-black italic text-green-700">Ghi trận xong!</div>
      <div className="mt-2 font-sans text-sm font-medium text-ink-500">Bảng xếp hạng đã được cập nhật.</div>
      <button onClick={() => { setPreview(null); setSaved(false); }} className="mt-5 cursor-pointer rounded-xl border-2 border-ink-900 bg-white px-4 py-2.5 font-sans text-[13px] font-extrabold text-ink-900 shadow-[0_2px_0_var(--color-ink-900)]" style={{ all: 'unset' }}>Ghi trận khác</button>
    </div>
  );

  if (preview) {
    const matchInfo = openMatches.find(m => m.id === preview.match_id);
    return (
      <div>
        <div className="mb-3.5 flex items-center gap-2.5 rounded-xl border-2 border-ink-900 bg-white p-3 shadow-[0_2px_0_var(--color-ink-900)]">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border-2 border-ink-900 bg-green-500 font-sans text-[9px] font-black text-white">CSV</div>
          <div className="min-w-0 flex-1">
            <div className="font-sans text-[13px] font-extrabold text-ink-900">{preview.rows.length} đĩa thủ · đã đọc</div>
            <div className="font-sans text-[11px] font-medium text-ink-500">Vòng {matchInfo?.round_number} · Trận {matchInfo?.match_number}</div>
          </div>
          <AdminChip variant="green">OK</AdminChip>
        </div>

        <div className="mb-3.5 rounded-2xl border-2 border-ink-900 bg-yellow-500 p-4 shadow-[0_4px_0_var(--color-ink-900)]">
          <div className="font-sans text-[9px] font-extrabold uppercase tracking-wider text-ink-900">TỶ SỐ TRẬN · TỪ FILE</div>
          <div className="mt-1.5 flex items-center justify-between gap-3.5">
            <span className="h-[22px] w-[22px] rounded-full border-2 border-ink-900 bg-green-500" />
            <div className="flex items-baseline gap-2 font-num text-4xl font-black italic leading-none">
              <span>{preview.green_score}</span>
              <span className="text-2xl font-bold not-italic text-ink-700">–</span>
              <span>{preview.red_score}</span>
            </div>
            <span className="h-[22px] w-[22px] rounded-full border-2 border-ink-900 bg-red-500" />
          </div>
        </div>

        <div className="mb-4 overflow-hidden rounded-xl border border-ink-200 bg-white shadow-[0_4px_0_var(--color-ink-900)]">
          <div className="overflow-x-auto">
            <div className="min-w-[460px]">
              <div className="grid items-center gap-1.5 border-b border-ink-200 bg-green-050 px-3 py-2.5 font-sans text-[9px] font-extrabold uppercase tracking-wider text-ink-500" style={{ gridTemplateColumns: '20px minmax(0,1fr) 28px 28px 28px 28px 28px 28px 28px' }}>
                <div/>
                <div>Đĩa thủ</div>
                <div className="text-right">G</div>
                <div className="text-right">A</div>
                <div className="text-right">B</div>
                <div className="text-right">TA</div>
                <div className="text-right">D</div>
                <div className="text-right">STL</div>
                <div className="text-right">PP</div>
              </div>
              {preview.rows.map((r, i) => (
                <div key={i} className={`grid items-center gap-1.5 px-3 py-2 ${i < preview.rows.length - 1 ? 'border-b border-ink-100' : ''}`} style={{ gridTemplateColumns: '20px minmax(0,1fr) 28px 28px 28px 28px 28px 28px 28px' }}>
                  <span className={`h-3 w-3 rounded-full border-[1.5px] border-ink-900 ${r.team === 'green' ? 'bg-green-500' : 'bg-red-500'}`} />
                  <span className="font-sans text-xs font-bold text-ink-900">{r.name}</span>
                  {(['g','a','b','ta','d','stl','pp'] as const).map(k => (
                    <div key={k} className="text-right font-num text-xs font-extrabold tabular-nums text-ink-700">{r[k]}</div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>

        {error && <div className="mb-3 rounded-lg border border-red-500 bg-red-100 px-3.5 py-2.5 font-sans text-[13px] font-bold text-red-600">{error}</div>}

        <div className="flex flex-col gap-2.5">
          <AdminButton fullWidth size="lg" variant="primary" onClick={handleSave}>
            {saving ? 'Đang lưu…' : `Xác nhận · Lưu trận`}
          </AdminButton>
          <AdminButton fullWidth variant="ghost" onClick={() => setPreview(null)}>Chọn file khác</AdminButton>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-4">
        <label className="mb-2 block font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-500">TRẬN ĐẤU</label>
        <select
          value={selectedMatch}
          onChange={e => setSelectedMatch(Number(e.target.value))}
          className="h-[50px] w-full cursor-pointer rounded-xl border-2 border-ink-900 bg-white px-3.5 font-sans text-[15px] font-semibold text-ink-900 shadow-[0_2px_0_var(--color-ink-900)]"
        >
          {openMatches.map(m => (
            <option key={m.id} value={m.id}>Vòng {m.round_number} · Trận {m.match_number} · {m.date}</option>
          ))}
          {openMatches.length === 0 && <option value="">Không có trận đấu nào để ghi</option>}
        </select>
      </div>

      <div
        className="flex flex-col items-center gap-3.5 rounded-2xl border-2 border-dashed border-ink-900 bg-white p-8 text-center"
        onDragOver={e => e.preventDefault()}
        onDrop={e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) handleFile(f); }}
      >
        <div className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-ink-900 bg-yellow-500 shadow-[0_2px_0_var(--color-ink-900)]">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
        </div>
        <div className="font-display text-xl font-black italic leading-none tracking-tight text-ink-900">
          Kéo file CSV<br/>vào đây<span className="text-green-500">.</span>
        </div>
        <span className="font-sans text-xs font-medium text-ink-500">hoặc</span>
        <AdminButton variant="ink" size="md" onClick={() => fileRef.current?.click()}>Chọn file từ thiết bị</AdminButton>
        <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f); }} />
      </div>

      <div className="mt-4 rounded-xl border-[1.5px] border-green-700 bg-green-050 p-3.5">
        <div className="font-sans text-xs font-extrabold text-green-700">Định dạng CSV</div>
        <div className="mt-1 font-sans text-xs font-medium leading-snug text-ink-700">
          Cột: <strong>name, team, g, a, b, ta, d, stl, pp</strong><br/>
          team = <strong>green</strong> hoặc <strong>red</strong>
        </div>
      </div>

      {error && <div className="mt-3 rounded-lg border border-red-500 bg-red-100 px-3.5 py-2.5 font-sans text-[13px] font-bold text-red-600">{error}</div>}
    </div>
  );
}
```

- [ ] **Step 2: Verify build**

Run: `npx tsc --noEmit && npm run build`
Expected: 0 errors.

- [ ] **Step 3: Commit**

```bash
git add app/admin/ket-qua/UploadForm.tsx
git -c commit.gpgsign=false commit -m "style(upload): migrate UploadForm to Tailwind"
```

---

## Task 15: Home page — Tailwind + responsive King/Queen

**Files:**
- Modify: `app/page.tsx`

- [ ] **Step 1: Replace `app/page.tsx` with**

```typescript
import Link from 'next/link';
import {
  getActiveSeason, getSeasonLeaderboard, getMatchdays,
  getMatchesForMatchday, getMatchMvp, getPlayer,
} from '@/lib/db';
import { seedIfEmpty } from '@/lib/seed';
import { sortLeaderboard } from '@/lib/leaderboard';
import { formatScore } from '@/lib/scoring';
import NavBar from '@/components/NavBar';
import Footer from '@/components/Footer';
import Leaderboard from '@/components/Leaderboard';
import MatchdayCard from '@/components/MatchdayCard';

export const dynamic = 'force-dynamic';

export default function HomePage() {
  seedIfEmpty();

  const season = getActiveSeason();
  if (!season) {
    return (
      <div className="flex min-h-screen items-center justify-center font-sans text-ink-500">
        Chưa có mùa nào. Hãy vào trang admin để bắt đầu.
      </div>
    );
  }

  const rows = getSeasonLeaderboard(season.id);
  const ranked = sortLeaderboard(rows);

  const king  = ranked.find(r => r.gender === 'male')   ?? null;
  const queen = ranked.find(r => r.gender === 'female') ?? null;

  const matchdays = getMatchdays(season.id);
  const completed = matchdays.filter(m => m.status === 'completed');
  const upcoming  = matchdays.filter(m => m.status === 'upcoming').sort((a, b) => a.round_number - b.round_number);

  const recentCompleted = completed.slice(0, 4);
  const nextGame = upcoming[0] ? `${upcoming[0].date} · ${upcoming[0].time}` : null;
  const seasonLabel = `MÙA ${season.number}`;

  const matchdaySummaries = recentCompleted.map(md => ({
    id: md.id,
    round_number: md.round_number,
    date: md.date,
    status: md.status,
    matches: getMatchesForMatchday(md.id).map(m => {
      const mvpId = m.status === 'completed' ? getMatchMvp(m.id) : null;
      return {
        id: m.id,
        match_number: m.match_number,
        green_score: m.green_score,
        red_score: m.red_score,
        status: m.status,
        mvp_name: mvpId ? getPlayer(mvpId)?.name ?? null : null,
      };
    }),
  }));

  const upcomingSummaries = upcoming.slice(0, 2).map(md => ({
    id: md.id,
    round_number: md.round_number,
    date: md.date,
    status: md.status,
    matches: getMatchesForMatchday(md.id).map(m => ({
      id: m.id,
      match_number: m.match_number,
      green_score: null,
      red_score: null,
      status: m.status,
      mvp_name: null,
    })),
  }));

  return (
    <>
      <NavBar season={seasonLabel} nextGame={nextGame} />
      <main className="mx-auto w-full max-w-[1240px] px-4 pt-7 pb-14 md:px-6">
        <div className="grid items-start gap-6 md:grid-cols-[1fr_360px]">
          <Leaderboard rows={rows} season={`${seasonLabel} · VÒNG ${completed.length}/${season.total_rounds}`} />

          <aside className="flex flex-col gap-5">
            <KingQueenPanel king={king} queen={queen} />

            {matchdaySummaries.length > 0 && (
              <div className="flex flex-col gap-3">
                <SidebarHeader title="Vòng gần nhất" sub={matchdaySummaries[0].date} />
                {matchdaySummaries.map(md => <MatchdayCard key={md.id} matchday={md} />)}
              </div>
            )}

            {upcomingSummaries.length > 0 && (
              <div className="flex flex-col gap-3">
                <SidebarHeader title="Sắp tới" sub={`Vòng ${upcomingSummaries[0].round_number} · ${upcomingSummaries[0].date}`} />
                {upcomingSummaries.map(md => <MatchdayCard key={md.id} matchday={md} />)}
              </div>
            )}
          </aside>
        </div>
      </main>
      <Footer />
    </>
  );
}

function SidebarHeader({ title, sub }: { title: string; sub: string }) {
  return (
    <div className="flex flex-col gap-0.5 px-1">
      <h3 className="m-0 font-sans text-lg font-extrabold tracking-tight text-ink-900">{title}</h3>
      <span className="font-sans text-xs font-medium text-ink-500">{sub}</span>
    </div>
  );
}

type Royal = { player_id: string; name: string; score: number } | null;

function KingQueenPanel({ king, queen }: { king: Royal; queen: Royal }) {
  return (
    <div className="flex flex-col gap-3">
      <SidebarHeader title="Đua King / Queen" sub="Top theo Score · cả mùa" />
      <div className="overflow-hidden rounded-xl border border-ink-200 bg-white shadow-[0_4px_0_var(--color-ink-900)]">
        <div className="flex flex-col md:flex-row">
          <div className="flex-1"><RoyalRow label="KING" emoji="♔" royal={king} /></div>
          <div className="h-px bg-ink-200 md:h-auto md:w-px" />
          <div className="flex-1"><RoyalRow label="QUEEN" emoji="♕" royal={queen} /></div>
        </div>
      </div>
    </div>
  );
}

function RoyalRow({ label, emoji, royal }: { label: string; emoji: string; royal: Royal }) {
  return (
    <Link href={royal ? `/dia-thu/${royal.player_id}` : '#'} className="flex h-full items-center gap-3 p-4 no-underline">
      <span className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-ink-900 bg-yellow-500 font-display text-lg font-black text-ink-900">{emoji}</span>
      <div className="min-w-0 flex-1">
        <div className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-500">{label}</div>
        <div className="font-sans text-sm font-extrabold text-ink-900">{royal?.name ?? '—'}</div>
      </div>
      {royal && (
        <span className="font-num text-xl font-black italic tabular-nums text-green-700">{formatScore(royal.score)}</span>
      )}
    </Link>
  );
}
```

The home page uses a 2-column grid `md:grid-cols-[1fr_360px]` that collapses to single column on mobile, so the leaderboard fills viewport on mobile and the King/Queen + sidebar stack below.

- [ ] **Step 2: Verify build**

Run: `npx tsc --noEmit && npm run build`
Expected: 0 errors.

- [ ] **Step 3: Commit**

```bash
git add app/page.tsx
git -c commit.gpgsign=false commit -m "feat(mobile): stack home sidebar below leaderboard"
```

---

## Task 16: Schedule pages — Tailwind

**Files:**
- Modify: `app/tran-dau/page.tsx`
- Modify: `app/tran-dau/[matchId]/page.tsx`

- [ ] **Step 1: Replace `app/tran-dau/page.tsx` with**

```typescript
import { getActiveSeason, getMatchdays, getMatchesForMatchday, getMatchMvp, getPlayer } from '@/lib/db';
import NavBar from '@/components/NavBar';
import Footer from '@/components/Footer';
import MatchdayCard from '@/components/MatchdayCard';

export const dynamic = 'force-dynamic';

export default function MatchdaysPage() {
  const season = getActiveSeason();
  if (!season) return null;

  const matchdays = getMatchdays(season.id);
  const summaries = matchdays.map(md => ({
    id: md.id,
    round_number: md.round_number,
    date: md.date,
    status: md.status,
    matches: getMatchesForMatchday(md.id).map(m => {
      const mvpId = m.status === 'completed' ? getMatchMvp(m.id) : null;
      return {
        id: m.id,
        match_number: m.match_number,
        green_score: m.green_score,
        red_score: m.red_score,
        status: m.status,
        mvp_name: mvpId ? getPlayer(mvpId)?.name ?? null : null,
      };
    }),
  }));

  return (
    <>
      <NavBar season={`MÙA ${season.number}`} nextGame={null} />
      <main className="mx-auto flex w-full max-w-[920px] flex-col gap-4 px-4 pt-7 pb-14 md:px-6">
        <h1 className="font-display text-3xl font-black italic tracking-tight text-ink-900 md:text-4xl">Tất cả vòng đấu</h1>
        {summaries.map(md => <MatchdayCard key={md.id} matchday={md} />)}
      </main>
      <Footer />
    </>
  );
}
```

- [ ] **Step 2: Replace `app/tran-dau/[matchId]/page.tsx` with**

```typescript
import { notFound } from 'next/navigation';
import { getMatch, getMatchday, getRoster, getActiveSeason } from '@/lib/db';
import NavBar from '@/components/NavBar';
import Footer from '@/components/Footer';
import MatchOverview from '@/components/MatchOverview';

export const dynamic = 'force-dynamic';

export default async function MatchPage({ params }: { params: Promise<{ matchId: string }> }) {
  const { matchId } = await params;
  const match = getMatch(Number(matchId));
  if (!match) notFound();
  const matchday = getMatchday(match.matchday_id);
  if (!matchday) notFound();
  const roster = getRoster(match.id);
  const season = getActiveSeason();

  return (
    <>
      <NavBar season={season ? `MÙA ${season.number}` : ''} nextGame={null} />
      <main className="mx-auto w-full max-w-[1080px] px-4 pt-7 pb-14 md:px-6">
        <MatchOverview matchday={matchday} match={match} roster={roster} />
      </main>
      <Footer />
    </>
  );
}
```

- [ ] **Step 3: Verify build**

Run: `npx tsc --noEmit && npm run build`
Expected: 0 errors.

- [ ] **Step 4: Commit**

```bash
git add app/tran-dau/page.tsx app/tran-dau/[matchId]/page.tsx
git -c commit.gpgsign=false commit -m "style(schedule): migrate schedule pages to Tailwind"
```

---

## Task 17: Player profile page — Tailwind

**Files:**
- Modify: `app/dia-thu/[id]/page.tsx`

- [ ] **Step 1: Replace `app/dia-thu/[id]/page.tsx` with**

```typescript
import { notFound } from 'next/navigation';
import { getPlayer, getActiveSeason, getSeasonLeaderboard, getPlayerMatchLog } from '@/lib/db';
import NavBar from '@/components/NavBar';
import Footer from '@/components/Footer';
import PlayerProfile from '@/components/PlayerProfile';

export const dynamic = 'force-dynamic';

export default async function PlayerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const player = getPlayer(id);
  if (!player) notFound();

  const season = getActiveSeason();
  if (!season) notFound();

  const rows = getSeasonLeaderboard(season.id);
  const totalsRow = rows.find(r => r.player_id === id);
  if (!totalsRow) notFound();

  const log = getPlayerMatchLog(id, season.id).map(l => ({
    match_id: l.match_id,
    round_number: l.round_number,
    match_number: l.match_number,
    date: l.date,
    team: l.team,
    green_score: l.green_score,
    red_score: l.red_score,
    g: l.g, a: l.a, b: l.b, ta: l.ta, d: l.d, stl: l.stl, pp: l.pp,
  }));

  return (
    <>
      <NavBar season={`MÙA ${season.number}`} nextGame={null} />
      <main className="mx-auto w-full max-w-[1240px] px-4 pt-7 pb-14 md:px-6">
        <PlayerProfile totals={totalsRow} log={log} />
      </main>
      <Footer />
    </>
  );
}
```

- [ ] **Step 2: Verify build**

Run: `npx tsc --noEmit && npm run build`
Expected: 0 errors.

- [ ] **Step 3: Commit**

```bash
git add app/dia-thu/[id]/page.tsx
git -c commit.gpgsign=false commit -m "style(profile): migrate profile page wrapper to Tailwind"
```

---

## Task 18: Admin pages — Tailwind batch migration

**Files:**
- Modify: `app/admin/page.tsx`
- Modify: `app/admin/login/page.tsx`
- Modify: `app/admin/login/LoginForm.tsx`
- Modify: `app/admin/dia-thu/page.tsx`
- Modify: `app/admin/dia-thu/them/page.tsx`
- Modify: `app/admin/ket-qua/page.tsx`
- Modify: `app/admin/lich-tran/page.tsx`
- Modify: `app/admin/lich-tran/them/page.tsx`
- Modify: `app/admin/lich-tran/[matchdayId]/sua/page.tsx`
- Modify: `app/admin/mua-giai/page.tsx`
- Modify: `app/admin/mua-giai/SeasonActions.tsx`

For each file in this list: read current content, then convert each `style={{...}}` prop to a `className="..."` Tailwind equivalent following the patterns established in Tasks 5–14. Specifically:

- Replace `var(--green-500)` → `bg-green-500` / `text-green-500` / `border-green-500` (etc. by use)
- Replace `var(--ink-900)`, `var(--ink-200)`, `var(--ink-100)` similarly
- Replace inline padding `padding: '16px 20px'` → `px-5 py-4` etc.
- Replace `fontFamily: 'var(--font-sans)'` → `font-sans`; `var(--font-display)` → `font-display`; `var(--font-num)` → `font-num`
- Replace `fontVariantNumeric: 'tabular-nums'` → `tabular-nums`
- Replace `boxShadow: '0 2px 0 var(--ink-900)'` → `shadow-[0_2px_0_var(--color-ink-900)]`
- Mobile padding: where layout has fixed horizontal padding ≥20px, change to `px-4 md:px-6` for responsive padding
- Where a fixed-width grid has more than 2 columns and the cells are < 60px wide, wrap in `overflow-x-auto` (e.g., any preview table)

Important — admin pages use `AdminShell` for layout. The shell already handles top bar + bottom nav + max-width. Inside the shell, page content lives in a wrapper that should use:

```typescript
<div className="px-4 pt-2 pb-4 md:px-6">
  {/* page content */}
</div>
```

- [ ] **Step 1: `app/admin/page.tsx`** — read current content, apply conversion. Common patterns: card grid w/ admin shortcut links — use `grid grid-cols-1 gap-3 md:grid-cols-2`. Each link card: `flex items-center gap-3 rounded-xl border-2 border-ink-900 bg-white p-4 shadow-[0_2px_0_var(--color-ink-900)] no-underline`.

- [ ] **Step 2: `app/admin/login/page.tsx`** and **`LoginForm.tsx`** — single-column form, vertical centering. Wrap form in `flex min-h-screen items-center justify-center px-4`. Form container `w-full max-w-sm`. Use `AdminField` and `AdminButton` from `AdminShell`.

- [ ] **Step 3: `app/admin/dia-thu/page.tsx`** — players list. Dual rendering for mobile/desktop:

For each player, mobile shows a card (`md:hidden`):
```typescript
<li className="flex items-center justify-between gap-3 rounded-xl border border-ink-200 bg-white p-3 shadow-[0_2px_0_var(--color-ink-900)]">
  <div className="min-w-0 flex-1">
    <div className="truncate font-sans text-sm font-extrabold text-ink-900">{p.name}</div>
    <div className="font-sans text-[11px] font-medium uppercase tracking-wider text-ink-500">{p.role}</div>
  </div>
  <span className={`rounded-full border-2 border-ink-900 px-2 py-0.5 font-sans text-[10px] font-black uppercase ${p.gender === 'female' ? 'bg-red-500 text-white' : 'bg-green-500 text-white'}`}>
    {p.gender === 'female' ? 'NỮ' : 'NAM'}
  </span>
</li>
```

Desktop shows a table (`hidden md:table`):
```typescript
<table className="hidden w-full md:table">
  <thead>
    <tr className="border-b border-ink-200 bg-green-050 text-left font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-500">
      <th className="px-4 py-2.5">Đĩa thủ</th>
      <th className="px-4 py-2.5">Vai trò</th>
      <th className="px-4 py-2.5">Giới</th>
    </tr>
  </thead>
  <tbody>
    {players.map(p => (
      <tr key={p.id} className="border-b border-ink-100">
        <td className="px-4 py-3 font-sans text-sm font-bold text-ink-900">{p.name}</td>
        <td className="px-4 py-3 font-sans text-[12px] font-medium uppercase tracking-wider text-ink-500">{p.role}</td>
        <td className="px-4 py-3">
          <span className={`rounded-full border-2 border-ink-900 px-2 py-0.5 font-sans text-[10px] font-black uppercase ${p.gender === 'female' ? 'bg-red-500 text-white' : 'bg-green-500 text-white'}`}>
            {p.gender === 'female' ? 'NỮ' : 'NAM'}
          </span>
        </td>
      </tr>
    ))}
  </tbody>
</table>
```

Wrap both in a single container; use `<ul className="flex flex-col gap-2 md:hidden">` for the mobile list.

- [ ] **Step 4: `app/admin/dia-thu/them/page.tsx`** — single-column form. Use `AdminField` for name + role inputs. Use a radio-button-ish gender selector:
```typescript
<div className="flex gap-2">
  <label className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-ink-900 bg-white p-3 font-sans font-extrabold has-[:checked]:bg-green-500 has-[:checked]:text-white">
    <input type="radio" name="gender" value="male" defaultChecked className="sr-only" />
    NAM
  </label>
  <label className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-ink-900 bg-white p-3 font-sans font-extrabold has-[:checked]:bg-red-500 has-[:checked]:text-white">
    <input type="radio" name="gender" value="female" className="sr-only" />
    NỮ
  </label>
</div>
```

- [ ] **Step 5: `app/admin/ket-qua/page.tsx`** — thin wrapper around `UploadForm`. Just convert any wrapping `style` props to Tailwind classes.

- [ ] **Step 6: `app/admin/lich-tran/page.tsx`** — matchday list. For each matchday card:
```typescript
<Link href={`/admin/lich-tran/${md.id}/sua`} className="block rounded-xl border-2 border-ink-900 bg-white p-4 shadow-[0_2px_0_var(--color-ink-900)] no-underline md:p-5">
  <div className="flex items-center justify-between">
    <div className="font-sans text-sm font-extrabold text-ink-900">VÒNG {md.round_number}</div>
    <span className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-500">{md.status}</span>
  </div>
  <div className="mt-1 font-sans text-xs font-medium text-ink-500">{md.date} · {md.time}</div>
  {md.completed_count !== undefined && (
    <div className="mt-2 font-sans text-[11px] font-bold text-green-700">{md.completed_count}/{md.total_count} trận xong</div>
  )}
</Link>
```

- [ ] **Step 7: `app/admin/lich-tran/them/page.tsx`** — add matchday form. Use `AdminField` and `AdminButton`. Stack vertically; full-width inputs.

- [ ] **Step 8: `app/admin/lich-tran/[matchdayId]/sua/page.tsx`** — wraps `RosterEditor` (already migrated in Task 13). Just convert any `style` props on the page wrapper to Tailwind.

- [ ] **Step 9: `app/admin/mua-giai/page.tsx`** and **`SeasonActions.tsx`** — season management page. Single column. Use `AdminButton` for actions; `AdminField` for inputs.

- [ ] **Step 10: Verify build after all admin migrations**

Run: `npx tsc --noEmit && npm run build`
Expected: 0 errors.

- [ ] **Step 11: Commit**

```bash
git add app/admin/
git -c commit.gpgsign=false commit -m "style(admin): migrate admin pages to Tailwind"
```

---

## Task 19: Browser smoke test — public surfaces

**Files:** none

- [ ] **Step 1: Start dev server**

Run: `npm run dev` (background)

- [ ] **Step 2: Open Chrome DevTools, set viewport to 375×667 (iPhone SE)**

- [ ] **Step 3: Check each public surface at 375px**

Visit each URL and verify:
- `/` — Home: no horizontal scroll; King/Queen panel stacks; leaderboard scrolls horizontally with sticky cols; matchday cards full width; bottom tab bar visible
- `/dia-thu/<id>` — Player profile: hero score sized down; season tiles in 2-col grid; match log cards stack
- `/tran-dau` — Schedule list: matchday cards full width
- `/tran-dau/<matchId>` — Match overview: green/red team panels stack vertically

For each surface confirm: bottom tab bar present, active tab highlighted, no overflow, touch targets ≥40px.

- [ ] **Step 4: Switch viewport to 1280×800 (desktop)**

Visit same URLs. Confirm:
- NavBar top bar shows tabs + (when applicable) next-game text
- Bottom tab bar hidden
- Leaderboard renders 13-col grid without horizontal scroll
- King/Queen panel side-by-side
- Match overview teams side-by-side

- [ ] **Step 5: Note any visual regressions**

If any layout breaks observed, report file path + viewport + screenshot description. Otherwise proceed.

---

## Task 20: Browser smoke test — admin surfaces

**Files:** none

- [ ] **Step 1: Log in via `/admin/login`**

Use `ADMIN_PASSWORD` env var or default `huc2026`.

- [ ] **Step 2: At 375px viewport, verify each admin surface**

- `/admin` — home grid of shortcuts
- `/admin/lich-tran` — matchday list
- `/admin/lich-tran/<matchdayId>/sua` — roster editor: match tabs visible at top; only one match's player list shown; tapping the other tab switches; team buttons hit ≥44px target
- `/admin/ket-qua` — upload form: match selector full width; drop zone visible; preview table scrolls horizontally on save preview
- `/admin/dia-thu` — players list: each player shown as a card, not a table
- `/admin/dia-thu/them` — add player: gender selector clearly toggles between NAM/NỮ
- `/admin/mua-giai` — season management visible

- [ ] **Step 3: At 1280px viewport, verify**

- AdminShell expands to 1080px max-width
- Roster editor renders both matches side-by-side, no tabs visible
- Players list shows as table, not cards

- [ ] **Step 4: Stop dev server**

---

## Task 21: PWA installability audit

**Files:** none

- [ ] **Step 1: Run production build**

Run: `npm run build && npm run start`

- [ ] **Step 2: Open Chrome → Application tab**

Navigate to `http://localhost:3000`. In DevTools → Application → Manifest:
- Confirm manifest parsed (no red errors)
- Confirm `name`, `short_name`, `theme_color`, `background_color`, `display: standalone` all populated
- Confirm 4 icons listed under "Icons" section; each loads without 404

- [ ] **Step 3: Run Lighthouse PWA audit**

DevTools → Lighthouse → check "Progressive Web App" → Generate report
Expected: "Installable" check passes. "PWA optimized" — installable manifest is required.

- [ ] **Step 4: Test install prompt**

Chrome address bar should show an install icon (+). Click → install dialog appears with HUC icon + name. Cancel.

- [ ] **Step 5: Stop production server**

---

## Task 22: Final build + tests + log review

**Files:** none

- [ ] **Step 1: Run full verification**

```bash
npx tsc --noEmit
npm test
npm run build
```

Expected:
- `tsc`: 0 errors
- `vitest`: 19/19 tests pass
- `next build`: 14 routes compiled, no warnings about manifest/icons

- [ ] **Step 2: Review commit log**

Run: `git log --oneline -25`
Expected: commits in order (Task 1 → 18) with clear messages. No merge commits, no untracked files.

Run: `git status`
Expected: clean working tree.

- [ ] **Step 3: Document completion**

The plan is complete. No commit needed for this task; verification only.
