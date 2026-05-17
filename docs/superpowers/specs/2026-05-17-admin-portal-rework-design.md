# Admin Portal Rework — Design

Status: approved (brainstorming)
Date: 2026-05-17

## Goal

Rework `/admin/*` portal:

1. Replace custom single-breakpoint shell with standard Tailwind breakpoints. Mobile (<lg) and desktop (≥lg) only.
2. Replace bottom-tab-only navigation with top-tab navigation on desktop; keep current 4-tab bottom nav on mobile.
3. Convert all four admin sections (`lich-tran`, `dia-thu`, `mua-giai`, `ghi-tran`) to master-detail layout on desktop with URL-driven selection.
4. Replace free-text date / time / venue inputs on the matchday form with custom pickers.
5. Migrate matchday date storage from legacy `'T7, 22/11'` strings to consistent `DD/MM/YYYY` end-to-end.

## Non-goals

- Public-side pages (`/`, `/tran-dau/*`, `/dia-thu/*`).
- Live event tracker.
- Leaderboard layout changes.
- Dark mode.
- Tablet-specific breakpoint.
- Dynamic venue CRUD (admin-managed venues table).
- ISO date storage; ISO datetime columns.
- Live event tracker at `/admin/tran-dau/[matchId]/track` — uses its own client-side shell, not `AdminShell`. Untouched by this rework.

---

## 1. Breakpoints

**Current:** custom `--breakpoint-md: 48rem` (768px) registered in `@theme` block of `app/globals.css`. Only `md:` variant used for desktop split.

**New:** drop the custom override. Use Tailwind default breakpoints, but only `lg:` (≥1024px) participates in the design. Anything below `lg` renders the mobile shell.

- Mobile: `<1024px`
- Desktop: `≥1024px`
- No tablet treatment. No `sm:` or `md:` variants introduced in admin code.

`app/globals.css` change: remove the `--breakpoint-md: 48rem;` line from `@theme`. Tailwind's defaults then resolve.

Any existing `md:` class usage inside admin files is replaced with `lg:` (the new desktop boundary).

---

## 2. Admin shell

`components/admin/AdminShell.tsx` rewritten.

**Layout:**

```
┌─────────────────────────────────────────────────────────────┐
│ ⬛ HUC.5v5    📅 Lịch  ▶ Ghi  👤 Đĩa  🏆 Mùa     season 3 │  ← brand + tabs (lg)
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  page content (max-w-screen-xl, centered)                   │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

```
┌──────────────────────┐
│ ⬛ HUC.5v5  ADMIN    │   ← brand only (mobile)
├──────────────────────┤
│                      │
│  page content        │
│                      │
├──────────────────────┤
│ 📅  ▶  👤  🏆        │   ← bottom nav (mobile only)
└──────────────────────┘
```

**Behavior:**

- Mobile (`<lg`): top brand bar + bottom 4-tab nav. Restyled but structurally unchanged from current.
- Desktop (`≥lg`): brand on left of top bar, four tab links inline immediately to the right, season label right-aligned. No bottom nav. Body uses `max-w-screen-xl` (1280px) and centers.
- Tab active state: green-500 background, ink-900 border + 2px shadow (same chip style as today's bottom nav).
- Detail pages on desktop do not change the shell (shell is constant; detail content swaps inside the master-detail layout — see §3).

**Preserved exports** (signatures unchanged):

- `AdminButton`
- `AdminField`
- `AdminChip`
- `SectionHead`

These keep their current API. Shell rewrite does not touch form-control components.

**Title / back-arrow prop**: the existing `title` and `back` props on `AdminShell` are dropped. With master-detail in place, detail headers belong in the detail pane itself, not the shell. Pages that previously passed `back="..."` now render their own back affordance in the detail content (mobile only — desktop never needs it since the rail is already visible).

---

## 3. Master-detail layout (desktop ≥lg)

All four sections (`lich-tran`, `dia-thu`, `mua-giai`, `ghi-tran`) become master-detail at `≥lg`. Mobile retains the current full-page list → full-page detail flow.

### 3.1 Routing

URL drives selection at both breakpoints (single source of truth). Detail-route convention is preserved per section (existing `/sua` suffix kept where present):

| Section | List route | Detail route | Status |
|---|---|---|---|
| `lich-tran` | `/admin/lich-tran` | `/admin/lich-tran/[matchdayId]/sua` | exists |
| `dia-thu` | `/admin/dia-thu` | `/admin/dia-thu/[id]/sua` | **broken — list links to it but route file missing; built as part of this rework** |
| `mua-giai` | `/admin/mua-giai` | `/admin/mua-giai/[seasonId]` | **new** |
| `ghi-tran` | `/admin/ghi-tran` | `/admin/ghi-tran/[matchId]` | **new (form extracted from inline)** |

At any depth, visiting the list route shows full-page list on mobile and list rail + empty pane on desktop. Visiting any detail route shows full-page detail on mobile and list rail + detail pane on desktop.

Browser back, forward, and deep links work naturally at both breakpoints because the URL alone determines what is rendered.

### 3.2 Implementation pattern

For each section, add `app/admin/<section>/layout.tsx` (server component).

Responsibilities:

1. Fetch the list of items once (`getMatchdays(seasonId)`, `getPlayers()`, etc.).
2. Render the layout tree:

```tsx
<AdminShell>
  <div className="flex">
    <ListRail items={items} activeId={activeIdFromPath} sectionHref="/admin/<section>" />
    <div className="flex-1 min-w-0">{children}</div>
  </div>
</AdminShell>
```

3. Active `[id]` is extracted from `usePathname()` in a small client wrapper (the rail itself is a client component; the layout passes the items as props).

**Responsive split** (CSS only):

- Rail: `hidden lg:block w-80 border-r-2 border-ink-900` — appears only on desktop.
- Children pane: `flex-1 min-w-0` — full-width on mobile, fills the rest on desktop.

On mobile (`<lg`), the rail is hidden and the children pane is the entire viewport. The list page (`/admin/<section>`) is itself a children render — on mobile this is the visible list; on desktop the children pane shows the empty-state prompt because the list lives in the rail.

To avoid rendering the list twice on mobile (once in the rail, once in `page.tsx`), the rail uses `hidden lg:block`. The list `page.tsx` continues to render its own mobile-formatted list (cards). On desktop, the rail is visible and `page.tsx` renders an empty-state pane instead.

**Empty state** (`/admin/<section>` on desktop): centered prompt in the right pane — e.g. "Chọn vòng đấu để xem chi tiết." plus a primary CTA ("+ Vòng mới") where applicable.

### 3.3 ListRail component

`components/admin/ListRail.tsx` — generic shell, content via children:

```tsx
<ListRail sectionHref="/admin/lich-tran" addHref="/admin/lich-tran/them" addLabel="Vòng mới">
  {items.map(m => (
    <ListRail.Item key={m.id} href={`/admin/lich-tran/${m.id}`} active={m.id === activeId}>
      <MatchdayRailRow matchday={m} />
    </ListRail.Item>
  ))}
</ListRail>
```

- Sticky internal scroll (`overflow-y-auto`).
- "+ Add" button pinned at top of rail.
- Active item: green-500 bg, ink-900 border, 2px shadow.
- Each section provides its own row sub-component (`MatchdayRailRow`, `PlayerRailRow`, etc.) to control density / fields shown.

### 3.4 Section-by-section detail-pane content

| Section | Rail row | Detail pane |
|---|---|---|
| `lich-tran` | round number, formatted date, venue, status chip | matchday detail: matches grid + actions (edit, cancel, add match) |
| `dia-thu` | avatar, name, gender chip | player edit form + per-season stat preview |
| `mua-giai` | season name/year, active/archived chip | archive controls, awards snapshot, league summary |
| `ghi-tran` | matches needing stats (matchday + team labels) | stat entry form |

Each section's detail content is whatever currently lives in `[id]/page.tsx` or `[id]/sua/page.tsx`. The migration to master-detail does not change the detail content itself — only where it is rendered (whole viewport on mobile, right pane on desktop).

### 3.5 Routes added / fixed

- `app/admin/ghi-tran/[matchId]/page.tsx` — **new.** Stat entry form (moved from the single page that currently embeds picker + form).
- `app/admin/mua-giai/[seasonId]/page.tsx` — **new.** Season detail with archive controls (moved from inline list in current `mua-giai/page.tsx` + `SeasonActions.tsx`).
- `app/admin/dia-thu/[id]/sua/page.tsx` — **new.** Player edit form. The current list page (`app/admin/dia-thu/page.tsx`) already links to this route via `<Link href={`/admin/dia-thu/${p.id}/sua`}>`, but no page file exists — the link 404s. This rework finally implements it.

Mobile: visiting `/admin/ghi-tran` shows the picker/list of matches needing stats; tapping one navigates to `/admin/ghi-tran/[matchId]`. Desktop: visiting `/admin/ghi-tran` shows the rail (matches needing stats) + empty pane; clicking a row updates URL and renders the form in the right pane. Same pattern applies to all four sections.

---

## 4. Pickers (matchday form)

Replace the free-text `AdminField` inputs for `date`, `time`, `venue` on `app/admin/lich-tran/them/page.tsx` and `app/admin/lich-tran/[matchdayId]/sua/page.tsx`.

### 4.1 DatePicker

`components/admin/DatePicker.tsx` — custom popover calendar.

- Trigger: button styled to match `AdminField` outer shell. Displays selected date as `T7, 22/11/2026` or placeholder when empty.
- Click → popover anchored below trigger (absolute-positioned within a relative wrapper). Click outside or Escape closes.
- Calendar grid:
  - 7 columns. Weekday header row: `T2 T3 T4 T5 T6 T7 CN` (Monday-first, Vietnamese).
  - Month/year header with `‹` and `›` arrows.
  - Weekend cells (T7, CN) get `bg-green-100` to surface match days.
  - Selected cell: `bg-green-500 text-white border-2 border-ink-900 shadow-[0_2px_0_var(--color-ink-900)]`.
  - Days outside the current month: `text-ink-300`.
- Implementation: hand-rolled grid (~80 LoC). No external date-picker dependency. Use native `Date` for month bounds.
- Output: writes `DD/MM/YYYY` string to a hidden input with the supplied `name`.

### 4.2 TimePicker

`components/admin/TimePicker.tsx` — chips + manual entry.

- Five preset chips: `15:00 16:00 17:00 18:00 19:00`. Single-select, click toggles.
- Manual input: `<input type="time">` directly below. Picking a chip syncs the input; editing the input deselects all chips.
- Output: `HH:MM` string written to a hidden input with the supplied `name`.

### 4.3 VenuePicker

`components/admin/VenuePicker.tsx` — radio chips.

- Reads preset list from `lib/venues.ts` (hardcoded array).
- All venues rendered as single-select toggle chips. No "Khác" / freetext fallback.
- Selected chip: green-500 bg, ink-900 border.
- Default selection: first item (`venues[0]`) when no `defaultValue`.
- Output: name string to hidden input with the supplied `name`.

### 4.4 Venue list

`lib/venues.ts`:

```ts
export const VENUES = [
  'Sân Hồ Tây',
  'Sân Mỹ Đình',
  'Sân Bách Khoa',
] as const;

export type Venue = (typeof VENUES)[number];
```

Initial entries TBD with the user during implementation — placeholder list above. Adding venues requires a code edit + redeploy (acceptable given low frequency).

---

## 5. Date storage migration (DD/MM/YYYY end-to-end)

### 5.1 Format contract

Storage format = `DD/MM/YYYY` (zero-padded). Time format unchanged: `HH:MM`. Weekday no longer stored; derived on render.

### 5.2 Schema

No column change. `matchdays.date TEXT NOT NULL` and `matchdays.time TEXT NOT NULL` remain.

`lib/db.ts:createMatchday` and `updateMatchday` add a runtime assertion: `date` must match `/^\d{2}\/\d{2}\/\d{4}$/`. Reject with `Error('invalid date format')` otherwise. Time assertion: `/^\d{2}:\d{2}$/`.

### 5.3 Migration script

`scripts/migrate-date-format.ts` — one-shot, idempotent.

Algorithm:

1. Open the SQLite database.
2. `SELECT id, season_id, date FROM matchdays`.
3. For each row:
   - If `date` matches `/^\d{2}\/\d{2}\/\d{4}$/` → skip (already migrated).
   - Else: parse legacy format `'T7, 22/11'`:
     - Strip optional weekday prefix (regex `/^(CN|T[2-7]),\s*/`).
     - Split remainder on `/` → `dd`, `mm`.
     - Derive year:
       - Look up `seasons.name` (TEXT, e.g. `'Mùa giải 2026'`); extract 4-digit year via regex.
       - If month `mm` ≥ 10, use season year; if `mm` ≤ 6, use season year + 1 (season spans Oct–Jun).
       - If ambiguous (mm in 7–9), log and skip (manual fix needed).
     - Format new value: `${dd}/${mm}/${year}`.
4. `UPDATE matchdays SET date = ? WHERE id = ?`.
5. Print summary: `migrated N / skipped M (already ok) / failed K (logged details)`.

Wrap in a transaction. Backup the DB file before running (`cp data/huc.db data/huc.db.bak-YYYYMMDD`).

Invoked via `npm run migrate:dates` (added to `package.json` `scripts`).

### 5.4 Display helpers

`lib/date.ts` (new):

```ts
export const VI_WEEKDAYS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'] as const;

export function parseDDMMYYYY(s: string): Date { ... }
export function formatMatchdayDate(s: string): string { ... }       // → 'T7, 22/11/2026'
export function formatMatchdayDateShort(s: string): string { ... }  // → 'T7, 22/11'
```

All matchday date renders go through these helpers. Audit sites with `grep -rn 'matchday.date\|md\.date\|\.date' app/ components/` during the implementation plan and update each call site.

### 5.5 Seed

`lib/seed.ts` updated: all seeded matchday `date` values switched from `'T7, 22/11'` to `'22/11/2026'` (and corresponding years for other rounds).

---

## 6. Component inventory

### New files

```
components/admin/
  AdminShell.tsx          (rewritten — top tabs + bottom nav, no sticky title)
  ListRail.tsx            (generic master-detail rail shell)
  DatePicker.tsx
  TimePicker.tsx
  VenuePicker.tsx
lib/
  venues.ts
  date.ts
scripts/
  migrate-date-format.ts
```

### Modified files

```
app/globals.css                                       (drop --breakpoint-md)
app/admin/lich-tran/layout.tsx                        (NEW master-detail wrapper)
app/admin/lich-tran/page.tsx                          (mobile list / desktop empty pane)
app/admin/lich-tran/them/page.tsx                     (pickers wired in)
app/admin/lich-tran/[matchdayId]/sua/page.tsx         (pickers wired in)
app/admin/dia-thu/layout.tsx                          (NEW master-detail wrapper)
app/admin/dia-thu/page.tsx                            (mobile list / desktop empty pane)
app/admin/dia-thu/[id]/sua/page.tsx                   (NEW — fills currently-broken link)
app/admin/mua-giai/layout.tsx                         (NEW)
app/admin/mua-giai/page.tsx                           (rail list / empty pane)
app/admin/mua-giai/[seasonId]/page.tsx                (NEW — extracted detail)
app/admin/mua-giai/SeasonActions.tsx                  (moved into [seasonId]/page.tsx tree)
app/admin/ghi-tran/layout.tsx                         (NEW)
app/admin/ghi-tran/page.tsx                           (matches-needing-stats list)
app/admin/ghi-tran/[matchId]/page.tsx                 (NEW — extracted form)
lib/db.ts                                             (format assertions on create/update)
lib/seed.ts                                           (seed in DD/MM/YYYY)
package.json                                          (add migrate:dates script)
```

Audit sweep for `md:` → `lg:` across all admin files in the implementation plan.

---

## 7. Test plan

### Vitest

- `lib/__tests__/date.test.ts` — `parseDDMMYYYY`, `formatMatchdayDate`, `formatMatchdayDateShort`. Cover leap years, single-digit pad, invalid input → throws.
- `lib/__tests__/migrate-date-format.test.ts` — pure function `inferLegacyDate(legacy: string, seasonYear: number)`:
  - `'T7, 22/11'` + 2026 → `'22/11/2026'`
  - `'CN, 04/01'` + 2025 → `'04/01/2026'` (year rollover)
  - `'T6, 15/08'` + 2026 → throws (ambiguous)
  - `'22/11/2026'` → returns unchanged
- `lib/__tests__/db-matchday.test.ts` — `createMatchday` rejects malformed `date` / `time`.

### Manual smoke (dev server)

- `npm run dev`, log in to `/admin/login` with `huc2026`.
- At ≥1024px: tab bar appears inline in brand bar; bottom nav absent; visiting `/admin/lich-tran` shows list rail + empty pane; click row → URL updates, right pane fills; switch tab; deep link directly to `/admin/lich-tran/<id>` — list rail + detail both visible.
- At <1024px: brand bar + bottom nav; visiting list shows full-page list; tapping row navigates to full-page detail.
- New matchday flow at both widths: pickers replace text fields; calendar opens, weekday picker accurate; chips select; submit → matchday saved with `22/11/2026` format; appears in rail; date displays as `T7, 22/11/2026` (or short variant) wherever rendered.
- Live tracker and public pages still render matchday dates correctly (regression check).

---

## 8. Risks / open questions

- **Migration year inference** for legacy data with months 7–9 fails closed (script logs + skips). Acceptable: seed data is fully under control; production data set is small.
- **Venue list contents** placeholder — confirm actual venues with user before merge.
- **`ghi-tran` and `mua-giai` route reshape** is a structural change. Anything that linked to those routes externally (CLAUDE.md mentions only) updates accordingly.
- **Public-side `md:` usage** not touched. Custom breakpoint removal from `@theme` affects every `md:` consumer; an audit sweep (admin + public) is part of the implementation plan to confirm public files use `md:` only as Tailwind default (768px), which is unchanged.

---

## 9. References

- `components/admin/AdminShell.tsx` — current shell + form controls.
- `app/admin/lich-tran/them/page.tsx` — matchday form (current).
- `lib/db.ts:initSchema` — `matchdays` table definition.
- `lib/seed.ts` — seed data referencing legacy date format.
- `CLAUDE.md` — anti-pattern notes, breakpoint conventions, Next 16 specifics.
