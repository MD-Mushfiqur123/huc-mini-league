# Admin Portal Rework Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rework `/admin/*` portal: standard Tailwind breakpoints, top-tab desktop nav + bottom-tab mobile nav, master-detail layout for all four sections, custom date/time/venue pickers on the matchday form, and DD/MM/YYYY date storage end-to-end.

**Architecture:** Three-phase build:
1. **Foundation** — DD/MM/YYYY date storage + display helpers + one-shot migration script (no UI churn).
2. **Pickers** — three new form-control components (Date, Time, Venue) wired into the matchday creation form.
3. **Shell + master-detail** — drop the custom `--breakpoint-md` token, rebuild `AdminShell` for top-tab desktop nav, add `app/admin/<section>/layout.tsx` per section with a `ListRail` master-detail pattern; URL drives selection at both breakpoints.

**Tech Stack:** Next.js 16 (App Router, Turbopack), React 19, TypeScript, Tailwind v4 (`@theme`), better-sqlite3, Vitest. No new runtime deps.

Spec: `docs/superpowers/specs/2026-05-17-admin-portal-rework-design.md`.

Commits in this repo must pass `-c commit.gpgsign=false` to `git commit` due to local signing server misconfig — every commit example below includes the flag.

---

## File Structure

### New files

```
lib/date.ts                                         # formatters + weekday helper
lib/venues.ts                                       # hardcoded venue presets
lib/__tests__/date.test.ts
lib/__tests__/migrate-date-format.test.ts
scripts/migrate-date-format.ts                      # one-shot DB date format migration
components/admin/DatePicker.tsx
components/admin/TimePicker.tsx
components/admin/VenuePicker.tsx
components/admin/ListRail.tsx
app/admin/lich-tran/layout.tsx
app/admin/dia-thu/layout.tsx
app/admin/dia-thu/[id]/sua/page.tsx                 # fills currently-broken link
app/admin/mua-giai/layout.tsx
app/admin/mua-giai/[seasonId]/page.tsx
app/admin/ghi-tran/layout.tsx
app/admin/ghi-tran/[matchId]/page.tsx               # extracted stat-entry form
```

### Modified files

```
app/globals.css                                     # drop --breakpoint-md
components/admin/AdminShell.tsx                     # top-tab desktop + bottom-tab mobile
lib/db.ts                                           # format assertions on insert
lib/seed.ts                                         # seed in DD/MM/YYYY
app/admin/lich-tran/page.tsx                        # rail-aware (mobile list / desktop empty)
app/admin/lich-tran/them/page.tsx                   # pickers wired in
app/admin/dia-thu/page.tsx                          # rail-aware
app/admin/mua-giai/page.tsx                         # rail-aware
app/admin/ghi-tran/page.tsx                         # rail-aware
package.json                                        # add `migrate:dates` script
app/page.tsx                                        # date formatter
app/tran-dau/page.tsx                               # date formatter
app/dia-thu/[id]/page.tsx                           # date formatter
app/admin/lich-tran/[matchdayId]/sua/page.tsx       # date formatter (read site)
app/admin/tran-dau/[matchId]/track/page.tsx         # date formatter
components/MatchOverview.tsx                        # date formatter
components/MatchdayCard.tsx                         # date formatter
```

### Out of scope

- Public-side layout / responsive (only date read sites updated).
- Live event tracker shell.
- Tablet breakpoint, dark mode.

---

# Phase A — Date storage migration

## Task 1: Date helpers + tests

**Files:**
- Create: `lib/date.ts`
- Create: `lib/__tests__/date.test.ts`

- [ ] **Step 1: Write failing tests**

Create `lib/__tests__/date.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import {
  parseDDMMYYYY,
  formatMatchdayDate,
  formatMatchdayDateShort,
  VI_WEEKDAYS,
  isDDMMYYYY,
} from '../date';

describe('isDDMMYYYY', () => {
  it('accepts DD/MM/YYYY', () => {
    expect(isDDMMYYYY('22/11/2026')).toBe(true);
    expect(isDDMMYYYY('01/01/2025')).toBe(true);
  });
  it('rejects other shapes', () => {
    expect(isDDMMYYYY('22/11')).toBe(false);
    expect(isDDMMYYYY('2026-11-22')).toBe(false);
    expect(isDDMMYYYY('T7, 22/11')).toBe(false);
    expect(isDDMMYYYY('22/11/26')).toBe(false);
    expect(isDDMMYYYY('')).toBe(false);
  });
});

describe('parseDDMMYYYY', () => {
  it('parses DD/MM/YYYY into a UTC Date', () => {
    const d = parseDDMMYYYY('22/11/2026');
    expect(d.getUTCFullYear()).toBe(2026);
    expect(d.getUTCMonth()).toBe(10);
    expect(d.getUTCDate()).toBe(22);
  });
  it('throws on malformed input', () => {
    expect(() => parseDDMMYYYY('22/11')).toThrow();
    expect(() => parseDDMMYYYY('99/99/2026')).toThrow();
  });
});

describe('formatMatchdayDate', () => {
  it('renders with Vietnamese weekday prefix and full year', () => {
    // 22/11/2026 is a Sunday
    expect(formatMatchdayDate('22/11/2026')).toBe('CN, 22/11/2026');
    // 21/11/2026 is a Saturday
    expect(formatMatchdayDate('21/11/2026')).toBe('T7, 21/11/2026');
  });
});

describe('formatMatchdayDateShort', () => {
  it('omits the year', () => {
    expect(formatMatchdayDateShort('22/11/2026')).toBe('CN, 22/11');
    expect(formatMatchdayDateShort('21/11/2026')).toBe('T7, 21/11');
  });
});

describe('VI_WEEKDAYS', () => {
  it('is indexed Sunday=0..Saturday=6', () => {
    expect(VI_WEEKDAYS[0]).toBe('CN');
    expect(VI_WEEKDAYS[1]).toBe('T2');
    expect(VI_WEEKDAYS[6]).toBe('T7');
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
npm test -- lib/__tests__/date.test.ts
```

Expected: FAIL with module-not-found / undefined-export errors.

- [ ] **Step 3: Implement `lib/date.ts`**

```ts
export const VI_WEEKDAYS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'] as const;
export type ViWeekday = (typeof VI_WEEKDAYS)[number];

const DDMMYYYY_RE = /^(\d{2})\/(\d{2})\/(\d{4})$/;

export function isDDMMYYYY(s: string): boolean {
  return DDMMYYYY_RE.test(s);
}

export function parseDDMMYYYY(s: string): Date {
  const match = DDMMYYYY_RE.exec(s);
  if (!match) throw new Error(`invalid DD/MM/YYYY: ${s}`);
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new Error(`invalid calendar date: ${s}`);
  }
  return date;
}

export function formatMatchdayDate(s: string): string {
  const d = parseDDMMYYYY(s);
  return `${VI_WEEKDAYS[d.getUTCDay()]}, ${s}`;
}

export function formatMatchdayDateShort(s: string): string {
  const d = parseDDMMYYYY(s);
  const [dd, mm] = s.split('/');
  return `${VI_WEEKDAYS[d.getUTCDay()]}, ${dd}/${mm}`;
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
npm test -- lib/__tests__/date.test.ts
```

Expected: 6 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/date.ts lib/__tests__/date.test.ts
git -c commit.gpgsign=false commit -m "feat(date): add DD/MM/YYYY helpers + Vietnamese weekday formatter"
```

---

## Task 2: DB write format assertions

**Files:**
- Modify: `lib/db.ts` (function `createMatchdayWithMatches`, ~line 209)

- [ ] **Step 1: Edit `createMatchdayWithMatches` to assert format**

Replace the body of `createMatchdayWithMatches` (in `lib/db.ts`) so the date/time strings are validated before insert. Find:

```ts
export function createMatchdayWithMatches(
  data: Omit<Matchday, 'id' | 'status'>,
  matchCount = 2,
): { matchday: Matchday; matches: Match[] } {
  const db = getDb();
  return db.transaction(() => {
    const result = db.prepare(`
      INSERT INTO matchdays (season_id, round_number, date, time, venue, notes, status)
      VALUES (?, ?, ?, ?, ?, ?, 'upcoming')
    `).run(data.season_id, data.round_number, data.date, data.time, data.venue, data.notes ?? null);
```

Add asserts above the transaction call:

```ts
export function createMatchdayWithMatches(
  data: Omit<Matchday, 'id' | 'status'>,
  matchCount = 2,
): { matchday: Matchday; matches: Match[] } {
  assertDateFormat(data.date);
  assertTimeFormat(data.time);
  const db = getDb();
  return db.transaction(() => {
    const result = db.prepare(`
      INSERT INTO matchdays (season_id, round_number, date, time, venue, notes, status)
      VALUES (?, ?, ?, ?, ?, ?, 'upcoming')
    `).run(data.season_id, data.round_number, data.date, data.time, data.venue, data.notes ?? null);
```

Then add these **exported** helpers near the top of the Matchdays section (immediately above `getMatchdays`, around line 200) — exported so the test can hit them without spinning up a SQLite connection:

```ts
const DDMMYYYY_RE = /^\d{2}\/\d{2}\/\d{4}$/;
const HHMM_RE = /^\d{2}:\d{2}$/;

export function assertDateFormat(date: string): void {
  if (!DDMMYYYY_RE.test(date)) {
    throw new Error(`matchday.date must be DD/MM/YYYY, got: ${date}`);
  }
}

export function assertTimeFormat(time: string): void {
  if (!HHMM_RE.test(time)) {
    throw new Error(`matchday.time must be HH:MM, got: ${time}`);
  }
}
```

- [ ] **Step 2: Write assertion test**

Create `lib/__tests__/db-matchday.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { assertDateFormat, assertTimeFormat } from '../db';

describe('assertDateFormat', () => {
  it('accepts DD/MM/YYYY', () => {
    expect(() => assertDateFormat('22/11/2026')).not.toThrow();
    expect(() => assertDateFormat('01/01/2025')).not.toThrow();
  });
  it('rejects legacy "T7, 22/11" form', () => {
    expect(() => assertDateFormat('T7, 22/11')).toThrow(/DD\/MM\/YYYY/);
  });
  it('rejects ISO YYYY-MM-DD form', () => {
    expect(() => assertDateFormat('2026-11-22')).toThrow(/DD\/MM\/YYYY/);
  });
  it('rejects 2-digit year', () => {
    expect(() => assertDateFormat('22/11/26')).toThrow(/DD\/MM\/YYYY/);
  });
  it('rejects empty', () => {
    expect(() => assertDateFormat('')).toThrow(/DD\/MM\/YYYY/);
  });
});

describe('assertTimeFormat', () => {
  it('accepts HH:MM', () => {
    expect(() => assertTimeFormat('17:00')).not.toThrow();
    expect(() => assertTimeFormat('09:30')).not.toThrow();
  });
  it('rejects "5pm"', () => {
    expect(() => assertTimeFormat('5pm')).toThrow(/HH:MM/);
  });
  it('rejects "17:0"', () => {
    expect(() => assertTimeFormat('17:0')).toThrow(/HH:MM/);
  });
  it('rejects empty', () => {
    expect(() => assertTimeFormat('')).toThrow(/HH:MM/);
  });
});
```

Testing the helpers directly (rather than going through `createMatchdayWithMatches`) sidesteps `lib/db.ts`'s singleton DB connection — the module captures `DB_PATH` at import-time, so test-time env mutation cannot redirect it. The helpers are pure; the integration path is exercised manually in Task 11's smoke test.

- [ ] **Step 3: Run test**

```bash
npm test -- lib/__tests__/db-matchday.test.ts
```

Expected: 9 PASS.

- [ ] **Step 4: Commit**

```bash
git add lib/db.ts lib/__tests__/db-matchday.test.ts
git -c commit.gpgsign=false commit -m "feat(db): assert DD/MM/YYYY + HH:MM format on matchday insert"
```

---

## Task 3: Legacy date inference (pure function + tests)

**Files:**
- Create: `scripts/migrate-date-format.ts` (skeleton)
- Create: `lib/__tests__/migrate-date-format.test.ts`

This task implements only the pure inference function and its tests. Task 4 wires the script to the DB.

- [ ] **Step 1: Write failing tests**

Create `lib/__tests__/migrate-date-format.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { inferLegacyDate } from '../../scripts/migrate-date-format';

describe('inferLegacyDate', () => {
  it('returns DD/MM/YYYY input unchanged', () => {
    expect(inferLegacyDate('22/11/2026', 2026)).toBe('22/11/2026');
  });

  it('parses "T7, 22/11" using season start year for months >= 10', () => {
    expect(inferLegacyDate('T7, 22/11', 2026)).toBe('22/11/2026');
    expect(inferLegacyDate('CN, 05/12', 2026)).toBe('05/12/2026');
    expect(inferLegacyDate('T6, 31/10', 2025)).toBe('31/10/2025');
  });

  it('parses "T2, 04/01" using season start year + 1 for months <= 6', () => {
    expect(inferLegacyDate('CN, 04/01', 2025)).toBe('04/01/2026');
    expect(inferLegacyDate('T7, 14/02', 2026)).toBe('14/02/2027');
    expect(inferLegacyDate('T3, 30/06', 2025)).toBe('30/06/2026');
  });

  it('parses "22/11" with no weekday prefix', () => {
    expect(inferLegacyDate('22/11', 2026)).toBe('22/11/2026');
  });

  it('zero-pads single-digit day/month', () => {
    expect(inferLegacyDate('T7, 4/11', 2026)).toBe('04/11/2026');
    expect(inferLegacyDate('T7, 04/1', 2025)).toBe('04/01/2026');
  });

  it('throws for ambiguous months 7-9', () => {
    expect(() => inferLegacyDate('T6, 15/08', 2026)).toThrow(/ambiguous/);
    expect(() => inferLegacyDate('CN, 01/07', 2025)).toThrow(/ambiguous/);
  });

  it('throws for unparseable input', () => {
    expect(() => inferLegacyDate('next saturday', 2026)).toThrow();
    expect(() => inferLegacyDate('', 2026)).toThrow();
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
npm test -- lib/__tests__/migrate-date-format.test.ts
```

Expected: FAIL with `Cannot find module` for `scripts/migrate-date-format`.

- [ ] **Step 3: Implement the pure function**

Create `scripts/migrate-date-format.ts`:

```ts
const DDMMYYYY_RE = /^\d{2}\/\d{2}\/\d{4}$/;
const WEEKDAY_PREFIX_RE = /^(CN|T[2-7]),\s*/;
const DDMM_RE = /^(\d{1,2})\/(\d{1,2})$/;

export function inferLegacyDate(raw: string, seasonStartYear: number): string {
  if (DDMMYYYY_RE.test(raw)) return raw;

  const stripped = raw.replace(WEEKDAY_PREFIX_RE, '').trim();
  const match = DDMM_RE.exec(stripped);
  if (!match) throw new Error(`unparseable matchday.date: "${raw}"`);

  const day = Number(match[1]);
  const month = Number(match[2]);
  if (!(day >= 1 && day <= 31 && month >= 1 && month <= 12)) {
    throw new Error(`invalid day/month in "${raw}"`);
  }

  let year: number;
  if (month >= 10) {
    year = seasonStartYear;
  } else if (month <= 6) {
    year = seasonStartYear + 1;
  } else {
    throw new Error(`ambiguous year for month ${month} in "${raw}" (months 7-9 not inferrable)`);
  }

  const dd = String(day).padStart(2, '0');
  const mm = String(month).padStart(2, '0');
  return `${dd}/${mm}/${year}`;
}
```

(The runtime DB walker is added in Task 4 — this task only delivers the pure function and its tests.)

- [ ] **Step 4: Run tests to verify they pass**

```bash
npm test -- lib/__tests__/migrate-date-format.test.ts
```

Expected: 7 PASS.

- [ ] **Step 5: Commit**

```bash
git add scripts/migrate-date-format.ts lib/__tests__/migrate-date-format.test.ts
git -c commit.gpgsign=false commit -m "feat(scripts): legacy matchday date inference (pure fn + tests)"
```

---

## Task 4: Migration script runner + npm command

**Files:**
- Modify: `scripts/migrate-date-format.ts` (append runner)
- Modify: `package.json` (add script)

- [ ] **Step 1: Add the DB-walker runner**

Edit `scripts/migrate-date-format.ts`. Add these imports at the **top of the file** (above the existing regex constants from Task 3):

```ts
import Database from 'better-sqlite3';
import path from 'path';
```

Then append the runner section to the **bottom of the file** (after `inferLegacyDate`):

```ts
// ───────────────────────────────────────────────────────────────
// Runner — invoked via `npm run migrate:dates`
// ───────────────────────────────────────────────────────────────

type MatchdayRow = { id: number; season_id: number; date: string };
type SeasonRow = { id: number; started_at: string | null };

function getSeasonYear(season: SeasonRow): number {
  if (season.started_at) {
    const m = /^(\d{4})/.exec(season.started_at);
    if (m) return Number(m[1]);
  }
  return new Date().getUTCFullYear();
}

export function runMigration(dbPath: string): { migrated: number; skipped: number; failed: number } {
  const db = new Database(dbPath);
  const seasons = db.prepare('SELECT id, started_at FROM seasons').all() as SeasonRow[];
  const seasonYear = new Map<number, number>();
  for (const s of seasons) seasonYear.set(s.id, getSeasonYear(s));

  const rows = db.prepare('SELECT id, season_id, date FROM matchdays').all() as MatchdayRow[];
  const update = db.prepare('UPDATE matchdays SET date = ? WHERE id = ?');

  let migrated = 0;
  let skipped = 0;
  let failed = 0;

  const txn = db.transaction(() => {
    for (const row of rows) {
      try {
        const year = seasonYear.get(row.season_id) ?? new Date().getUTCFullYear();
        const next = inferLegacyDate(row.date, year);
        if (next === row.date) {
          skipped++;
          continue;
        }
        update.run(next, row.id);
        migrated++;
      } catch (err) {
        failed++;
        console.error(`  ✗ matchday id=${row.id} season=${row.season_id} date="${row.date}": ${(err as Error).message}`);
      }
    }
  });

  txn();
  db.close();
  return { migrated, skipped, failed };
}

// Entry-point guard — works under tsx (which sets up require.main correctly
// for both CJS and ESM-loaded TS).
if (typeof require !== 'undefined' && require.main === module) {
  const dbPath = process.env.HUC_DB_PATH ?? path.join(process.cwd(), 'data', 'huc.db');
  console.log(`→ migrating ${dbPath}`);
  console.log('  (backup first: cp data/huc.db data/huc.db.bak-$(date +%Y%m%d))');
  const summary = runMigration(dbPath);
  console.log(`✓ migrated ${summary.migrated} / skipped ${summary.skipped} / failed ${summary.failed}`);
  process.exit(summary.failed > 0 ? 1 : 0);
}
```

- [ ] **Step 2: Add npm script**

Edit `package.json`, in the `"scripts"` block, add the line below after `"icons": "..."`:

```json
"migrate:dates": "tsx scripts/migrate-date-format.ts",
```

The dev dependency `tsx` may not yet be installed. Check first:

```bash
npm ls tsx
```

If not installed:

```bash
npm install --save-dev tsx
```

- [ ] **Step 3: Backup current DB and dry-run**

```bash
cp data/huc.db data/huc.db.bak-pre-date-migration
npm run migrate:dates
```

Expected output (numbers depend on seed state — example):

```
→ migrating /home/csessh/Documents/HUC/data/huc.db
  (backup first: cp data/huc.db data/huc.db.bak-$(date +%Y%m%d))
✓ migrated 3 / skipped 0 / failed 0
```

If anything goes to `failed`, inspect the logged rows, fix the data manually (`sqlite3 data/huc.db "UPDATE matchdays SET date='DD/MM/YYYY' WHERE id=?"`), and re-run. The script is idempotent — already-migrated rows go to `skipped`.

- [ ] **Step 4: Verify by reading back**

```bash
sqlite3 data/huc.db "SELECT id, date FROM matchdays;"
```

Expected: every row shows `DD/MM/YYYY` format. None look like `T7, 22/11`.

- [ ] **Step 5: Run all tests to make sure nothing broke**

```bash
npm test
```

Expected: all suites pass.

- [ ] **Step 6: Commit**

```bash
git add scripts/migrate-date-format.ts package.json package-lock.json
git -c commit.gpgsign=false commit -m "feat(scripts): runnable migrate:dates script + tsx devdep"
```

---

## Task 5: Seed in DD/MM/YYYY

**Files:**
- Modify: `lib/seed.ts`

- [ ] **Step 1: Replace seed date strings**

Open `lib/seed.ts`. Every literal of the form `'T<N>, DD/MM'` or `'CN, DD/MM'` in a seed `matchdays` row becomes a literal `'DD/MM/YYYY'` with the appropriate year. Use the same year-inference rule the migration uses: months ≥10 = season start year, months ≤6 = season start year + 1.

The existing seed file has three example rows mentioned in the codebase (round 1–3). Replace each `date: 'T7, DD/MM'` with `date: 'DD/MM/YYYY'`. Read the file end-to-end and update every occurrence — don't skip any.

Example: `date: 'T7, 28/10'` for a season with `started_at: '2026-...'` becomes `date: '28/10/2026'`.

- [ ] **Step 2: Re-seed a fresh DB to confirm**

```bash
rm -f data/huc.db
npm run dev &
sleep 5
curl -s http://localhost:3000 > /dev/null
sqlite3 data/huc.db "SELECT round_number, date FROM matchdays ORDER BY round_number;"
kill %1
```

Expected: every `date` column matches `^\d{2}/\d{2}/\d{4}$`.

- [ ] **Step 3: Restore prod-like DB if needed**

If you wiped a real working DB:

```bash
cp data/huc.db.bak-pre-date-migration data/huc.db
```

- [ ] **Step 4: Commit**

```bash
git add lib/seed.ts
git -c commit.gpgsign=false commit -m "feat(seed): emit matchday dates in DD/MM/YYYY"
```

---

## Task 6: Swap read sites to formatter

**Files:**
- Modify: `app/page.tsx`
- Modify: `app/tran-dau/page.tsx`
- Modify: `app/dia-thu/[id]/page.tsx`
- Modify: `app/admin/lich-tran/page.tsx`
- Modify: `app/admin/lich-tran/[matchdayId]/sua/page.tsx`
- Modify: `app/admin/ghi-tran/page.tsx`
- Modify: `app/admin/tran-dau/[matchId]/track/page.tsx`
- Modify: `components/MatchOverview.tsx`
- Modify: `components/MatchdayCard.tsx`

- [ ] **Step 1: Audit read sites**

```bash
grep -rn "matchday\.date\|md\.date\|m\.date\b" app components 2>/dev/null | grep -v __tests__
```

The list at time of writing (cross-check before changing — the codebase may have shifted):

```
app/page.tsx:50           `${upcoming[0].date} · ${upcoming[0].time}`
app/page.tsx:56           date: md.date,
app/page.tsx:87           sub={matchdaySummaries[0].date}
app/admin/lich-tran/page.tsx:42                     {m.date}
app/admin/lich-tran/page.tsx:73                     {m.date}
app/admin/lich-tran/[matchdayId]/sua/page.tsx:22    eyebrow={`VÒNG ${matchday.round_number} · ${matchday.date}`}
app/admin/ghi-tran/page.tsx:26                      {m.date}
app/admin/tran-dau/[matchId]/track/page.tsx:24      date: matchday?.date ?? '',
app/dia-thu/[id]/page.tsx:25                        date: l.date,
components/MatchOverview.tsx:40                     {matchday.date}
components/MatchdayCard.tsx:26                      {matchday.date.toUpperCase()}
```

- [ ] **Step 2: Edit each site**

For each render of `<...>.date` that produces user-visible text:

- Add `import { formatMatchdayDate, formatMatchdayDateShort } from '@/lib/date';` near the top.
- Choose the helper based on context:
  - Headlines / cards where vertical space is tight → `formatMatchdayDateShort(x.date)` → `T7, 22/11`.
  - Page eyebrows, summary lines, anywhere full year aids clarity → `formatMatchdayDate(x.date)` → `T7, 22/11/2026`.
- For sites that *forward* the date as a string property (not render it), leave the raw value alone; only format at the leaf render site.

Recommended choices:

| File | Line | Old | New |
|---|---|---|---|
| `app/page.tsx` | 50 | `${upcoming[0].date} · ...` | `${formatMatchdayDateShort(upcoming[0].date)} · ${upcoming[0].time}` |
| `app/page.tsx` | 87 | `sub={matchdaySummaries[0].date}` | `sub={formatMatchdayDateShort(matchdaySummaries[0].date)}` |
| `app/admin/lich-tran/page.tsx` | 42 | `{m.date}` | `{formatMatchdayDate(m.date)}` |
| `app/admin/lich-tran/page.tsx` | 73 | `{m.date}` | `{formatMatchdayDateShort(m.date)}` |
| `app/admin/lich-tran/[matchdayId]/sua/page.tsx` | 22 | `VÒNG ${matchday.round_number} · ${matchday.date}` | `VÒNG ${matchday.round_number} · ${formatMatchdayDate(matchday.date)}` |
| `app/admin/ghi-tran/page.tsx` | 26 | `{m.date}` | `{formatMatchdayDateShort(m.date)}` |
| `components/MatchOverview.tsx` | 40 | `${matchday.date}` | `${formatMatchdayDate(matchday.date)}` |
| `components/MatchdayCard.tsx` | 26 | `${matchday.date.toUpperCase()}` | `${formatMatchdayDateShort(matchday.date).toUpperCase()}` |

For the sites at lines `app/page.tsx:56`, `app/tran-dau/page.tsx:16`, `app/dia-thu/[id]/page.tsx:25`, `app/admin/tran-dau/[matchId]/track/page.tsx:24`: these *forward* the raw string in an object/prop. Trace where each forwarded value renders — most flow into `MatchdayCard` or `MatchOverview` already covered. Leave the forwards as-is; the leaf renderer formats.

- [ ] **Step 3: Type check + tests**

```bash
npx tsc --noEmit
npm test
```

Expected: clean type check, all tests pass.

- [ ] **Step 4: Manual smoke**

```bash
npm run dev
```

- Visit `http://localhost:3000` — featured card date shows `T7, 22/11`.
- Visit `/admin/lich-tran` — upcoming card date shows `T7, 22/11/2026`; past-row date shows short variant.
- Visit a `/tran-dau/<id>` route — `MatchOverview` header shows long format.

Stop the dev server.

- [ ] **Step 5: Commit**

```bash
git add app components
git -c commit.gpgsign=false commit -m "refactor(date): route every matchday.date render through formatter helpers"
```

---

# Phase B — Form pickers

## Task 7: Venue preset list

**Files:**
- Create: `lib/venues.ts`

- [ ] **Step 1: Decide list with the user**

Default list (placeholder — replace if the user has a confirmed list):

- `Sân Hồ Tây`
- `Sân Mỹ Đình`
- `Sân Bách Khoa`

If the user has not confirmed, ask: "Venue list? Default proposal: Sân Hồ Tây / Sân Mỹ Đình / Sân Bách Khoa." Do not block on the answer — the file can be edited later (a one-line change). For now, commit the default and move on; flag this for follow-up.

- [ ] **Step 2: Write the file**

Create `lib/venues.ts`:

```ts
export const VENUES = [
  'Sân Hồ Tây',
  'Sân Mỹ Đình',
  'Sân Bách Khoa',
] as const;

export type Venue = (typeof VENUES)[number];

export const DEFAULT_VENUE: Venue = VENUES[0];
```

- [ ] **Step 3: Commit**

```bash
git add lib/venues.ts
git -c commit.gpgsign=false commit -m "feat(venues): hardcoded preset list (placeholder, confirm w/ user)"
```

---

## Task 8: VenuePicker component

**Files:**
- Create: `components/admin/VenuePicker.tsx`

No unit test — Vitest is configured for Node only (no jsdom), and the codebase has no component-testing setup. Verified manually via the form wire-up in Task 11.

- [ ] **Step 1: Implement**

Create `components/admin/VenuePicker.tsx`:

```tsx
'use client';

import { useState } from 'react';
import { VENUES, type Venue, DEFAULT_VENUE } from '@/lib/venues';

export function VenuePicker({ name, defaultValue }: { name: string; defaultValue?: string }) {
  const initial: Venue = (VENUES as readonly string[]).includes(defaultValue ?? '')
    ? (defaultValue as Venue)
    : DEFAULT_VENUE;
  const [selected, setSelected] = useState<Venue>(initial);

  return (
    <div className="flex flex-col gap-2">
      <label className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-500">
        SÂN
      </label>
      <div className="flex flex-wrap gap-2">
        {VENUES.map(v => {
          const active = v === selected;
          return (
            <button
              key={v}
              type="button"
              onClick={() => setSelected(v)}
              className={`cursor-pointer rounded-full border-2 border-ink-900 px-3.5 py-2 font-sans text-[12px] font-extrabold tracking-tight shadow-[0_2px_0_var(--color-ink-900)] ${
                active ? 'bg-green-500 text-white' : 'bg-white text-ink-900'
              }`}
            >
              {v}
            </button>
          );
        })}
      </div>
      <input type="hidden" name={name} value={selected} />
    </div>
  );
}
```

- [ ] **Step 2: Type check**

```bash
npx tsc --noEmit
```

Expected: clean.

- [ ] **Step 3: Commit**

```bash
git add components/admin/VenuePicker.tsx
git -c commit.gpgsign=false commit -m "feat(admin): VenuePicker — radio chips from preset list"
```

---

## Task 9: TimePicker component

**Files:**
- Create: `components/admin/TimePicker.tsx`

- [ ] **Step 1: Implement**

Create `components/admin/TimePicker.tsx`:

```tsx
'use client';

import { useState } from 'react';

const PRESETS = ['15:00', '16:00', '17:00', '18:00', '19:00'] as const;
const HHMM_RE = /^\d{2}:\d{2}$/;

export function TimePicker({ name, defaultValue = '17:00' }: { name: string; defaultValue?: string }) {
  const [value, setValue] = useState<string>(
    HHMM_RE.test(defaultValue) ? defaultValue : '17:00',
  );

  return (
    <div className="flex flex-col gap-2">
      <label className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-500">
        GIỜ BẮT ĐẦU
      </label>
      <div className="flex flex-wrap gap-2">
        {PRESETS.map(p => {
          const active = p === value;
          return (
            <button
              key={p}
              type="button"
              onClick={() => setValue(p)}
              className={`cursor-pointer rounded-full border-2 border-ink-900 px-3.5 py-2 font-num text-[12px] font-extrabold tracking-tight tabular-nums shadow-[0_2px_0_var(--color-ink-900)] ${
                active ? 'bg-green-500 text-white' : 'bg-white text-ink-900'
              }`}
            >
              {p}
            </button>
          );
        })}
      </div>
      <input
        type="time"
        value={value}
        onChange={e => setValue(e.target.value)}
        className="w-32 rounded-xl border-2 border-ink-900 bg-white px-3.5 py-2 font-num text-[13px] font-extrabold tracking-tight text-ink-900 shadow-[0_2px_0_var(--color-ink-900)] outline-none"
      />
      <input type="hidden" name={name} value={value} />
    </div>
  );
}
```

The visible `<input type="time">` and the hidden `<input name={name}>` share state — only the hidden one carries the form value to keep submission deterministic regardless of browser quirks around `type="time"` validation.

- [ ] **Step 2: Type check + commit**

```bash
npx tsc --noEmit
git add components/admin/TimePicker.tsx
git -c commit.gpgsign=false commit -m "feat(admin): TimePicker — preset chips + manual entry"
```

---

## Task 10: DatePicker component

**Files:**
- Create: `components/admin/DatePicker.tsx`

- [ ] **Step 1: Implement**

Create `components/admin/DatePicker.tsx`:

```tsx
'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { VI_WEEKDAYS, isDDMMYYYY } from '@/lib/date';

const VI_WEEKDAY_HEADERS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] as const;

function pad2(n: number): string { return String(n).padStart(2, '0'); }
function toDDMMYYYY(d: Date): string { return `${pad2(d.getUTCDate())}/${pad2(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`; }
function parseDDMMYYYYToUTC(s: string): Date {
  const [dd, mm, yyyy] = s.split('/').map(Number);
  return new Date(Date.UTC(yyyy, mm - 1, dd));
}

type Cell = { date: Date; inMonth: boolean; weekend: boolean };

function buildMonthGrid(viewYear: number, viewMonth0: number): Cell[] {
  const firstOfMonth = new Date(Date.UTC(viewYear, viewMonth0, 1));
  // Day-of-week with Monday=0 .. Sunday=6
  const dowMondayFirst = (firstOfMonth.getUTCDay() + 6) % 7;
  const gridStart = new Date(firstOfMonth);
  gridStart.setUTCDate(firstOfMonth.getUTCDate() - dowMondayFirst);

  const cells: Cell[] = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(gridStart);
    d.setUTCDate(gridStart.getUTCDate() + i);
    const dow = d.getUTCDay();
    cells.push({
      date: d,
      inMonth: d.getUTCMonth() === viewMonth0,
      weekend: dow === 0 || dow === 6,
    });
  }
  return cells;
}

export function DatePicker({ name, defaultValue }: { name: string; defaultValue?: string }) {
  const today = new Date();
  const initial = defaultValue && isDDMMYYYY(defaultValue) ? defaultValue : '';
  const [value, setValue] = useState<string>(initial);
  const [open, setOpen] = useState(false);

  const initialView = useMemo(() => {
    if (value) {
      const d = parseDDMMYYYYToUTC(value);
      return { y: d.getUTCFullYear(), m: d.getUTCMonth() };
    }
    return { y: today.getUTCFullYear(), m: today.getUTCMonth() };
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps

  const [viewY, setViewY] = useState(initialView.y);
  const [viewM, setViewM] = useState(initialView.m);

  const wrapRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    function onDoc(e: MouseEvent) {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const cells = buildMonthGrid(viewY, viewM);
  const monthLabel = `Tháng ${viewM + 1}, ${viewY}`;

  function shiftMonth(delta: number) {
    let y = viewY;
    let m = viewM + delta;
    if (m < 0) { m = 11; y -= 1; }
    if (m > 11) { m = 0; y += 1; }
    setViewY(y); setViewM(m);
  }

  function pick(cell: Cell) {
    const s = toDDMMYYYY(cell.date);
    setValue(s);
    setOpen(false);
  }

  const triggerLabel = value
    ? `${VI_WEEKDAYS[parseDDMMYYYYToUTC(value).getUTCDay()]}, ${value}`
    : 'Chọn ngày';

  return (
    <div className="flex flex-col gap-2" ref={wrapRef}>
      <label className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-500">
        NGÀY
      </label>
      <div className="relative">
        <button
          type="button"
          onClick={() => setOpen(o => !o)}
          className="flex w-full min-h-[50px] items-center justify-between rounded-xl border-2 border-ink-900 bg-white px-3.5 font-sans text-[15px] font-bold tracking-tight text-ink-900 shadow-[0_2px_0_var(--color-ink-900)] outline-none"
        >
          <span className={value ? '' : 'text-ink-300'}>{triggerLabel}</span>
          <span className="text-ink-500">▼</span>
        </button>

        {open && (
          <div className="absolute left-0 top-[58px] z-30 w-[300px] rounded-xl border-2 border-ink-900 bg-white p-3 shadow-[0_4px_0_var(--color-ink-900)]">
            <div className="mb-2 flex items-center justify-between font-sans text-[13px] font-extrabold text-ink-900">
              <button type="button" onClick={() => shiftMonth(-1)} className="cursor-pointer rounded-md px-2 py-1 hover:bg-ink-100">‹</button>
              <span>{monthLabel}</span>
              <button type="button" onClick={() => shiftMonth(1)} className="cursor-pointer rounded-md px-2 py-1 hover:bg-ink-100">›</button>
            </div>
            <div className="grid grid-cols-7 gap-1">
              {VI_WEEKDAY_HEADERS.map((h, i) => (
                <div
                  key={h}
                  className={`flex aspect-square items-center justify-center font-sans text-[10px] font-extrabold uppercase tracking-wider ${
                    i >= 5 ? 'text-green-700' : 'text-ink-500'
                  }`}
                >
                  {h}
                </div>
              ))}
              {cells.map((c, i) => {
                const selected = value === toDDMMYYYY(c.date);
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => pick(c)}
                    className={`flex aspect-square cursor-pointer items-center justify-center rounded-md font-num text-[12px] font-extrabold tabular-nums ${
                      selected
                        ? 'bg-green-500 text-white border-2 border-ink-900 shadow-[0_2px_0_var(--color-ink-900)]'
                        : c.inMonth
                        ? c.weekend
                          ? 'bg-green-100 text-ink-900 hover:bg-green-300'
                          : 'text-ink-900 hover:bg-ink-100'
                        : 'text-ink-300'
                    }`}
                  >
                    {c.date.getUTCDate()}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
      <input type="hidden" name={name} value={value} />
    </div>
  );
}
```

- [ ] **Step 2: Type check + commit**

```bash
npx tsc --noEmit
git add components/admin/DatePicker.tsx
git -c commit.gpgsign=false commit -m "feat(admin): DatePicker — popover calendar w/ Vietnamese weekdays"
```

---

## Task 11: Wire pickers into matchday-create form

**Files:**
- Modify: `app/admin/lich-tran/them/page.tsx`

- [ ] **Step 1: Swap text fields for pickers**

Open `app/admin/lich-tran/them/page.tsx`. Currently:

```tsx
<div className="grid gap-3" style={{ gridTemplateColumns: '1.4fr 1fr' }}>
  <AdminField label="NGÀY" name="date" placeholder="T7, 22/11" />
  <AdminField label="GIỜ" name="time" defaultValue="17:00" />
</div>
<AdminField label="SÂN" name="venue" defaultValue="Sân Hồ Tây" />
```

Replace those three lines with picker components:

```tsx
<DatePicker name="date" />
<TimePicker name="time" defaultValue="17:00" />
<VenuePicker name="venue" />
```

Add imports at the top:

```tsx
import { DatePicker } from '@/components/admin/DatePicker';
import { TimePicker } from '@/components/admin/TimePicker';
import { VenuePicker } from '@/components/admin/VenuePicker';
```

Remove the unused `AdminField` import if it's no longer referenced (the round-number field still uses it — keep then).

- [ ] **Step 2: Smoke test the flow**

```bash
npm run dev
```

- Log in at `/admin/login` with `huc2026`.
- Navigate to `/admin/lich-tran/them`.
- Confirm: date trigger opens calendar, weekends highlighted, picking a date closes popover and shows `T7, 22/11/2026` in trigger; time chips toggle; venue chips toggle.
- Submit the form. Check the DB:
  ```bash
  sqlite3 data/huc.db "SELECT date, time, venue FROM matchdays ORDER BY id DESC LIMIT 1;"
  ```
  Expected: `DD/MM/YYYY|HH:MM|<one of the preset venues>`.
- Visit `/admin/lich-tran` — newly-created matchday appears with formatted date.

Stop the dev server.

- [ ] **Step 3: Commit**

```bash
git add app/admin/lich-tran/them/page.tsx
git -c commit.gpgsign=false commit -m "feat(admin): wire DatePicker/TimePicker/VenuePicker into matchday create form"
```

---

# Phase C — Breakpoint + shell

## Task 12: Drop custom breakpoint

**Files:**
- Modify: `app/globals.css`

- [ ] **Step 1: Remove the custom breakpoint token**

In `app/globals.css`, find the `@theme` block and delete the line:

```css
--breakpoint-md: 48rem;
```

The line sits inside the `@theme { ... }` block alongside the color and font tokens.

- [ ] **Step 2: Audit md: usage in admin**

```bash
grep -rn "md:" app/admin components/admin 2>/dev/null
```

For each hit in admin code, change `md:` → `lg:`. Tailwind's default `md` is 768px (tablet); the design uses `lg` (1024px) as the desktop split. Current admin code uses `md:` as desktop because the custom token previously redefined `md` to 48rem.

Public-side files (`app/page.tsx`, `app/tran-dau/...`, `components/Leaderboard.tsx`, `components/MatchdayCard.tsx`, etc.) keep their `md:` classes — those switch from the old custom 48rem to Tailwind's default 48rem, which is the same numeric value. No change to public layout.

Do NOT do a global find-replace of `md:` → `lg:`. Confine the swap to `app/admin/` and `components/admin/`.

- [ ] **Step 3: Type check + lint**

```bash
npx tsc --noEmit
npm run lint
```

- [ ] **Step 4: Visual spot check**

```bash
npm run dev
```

Open `/admin/lich-tran` at viewport widths 700 / 900 / 1100. The current shell should still render acceptably (deeper rework happens in Task 14). Mainly confirm no admin pages broke catastrophically.

Stop the dev server.

- [ ] **Step 5: Commit**

```bash
git add app/globals.css app/admin components/admin
git -c commit.gpgsign=false commit -m "refactor(admin): drop custom --breakpoint-md, swap md: → lg: in admin code"
```

---

## Task 13: AdminShell rewrite

**Files:**
- Modify: `components/admin/AdminShell.tsx`

- [ ] **Step 1: Rewrite the shell**

Replace the existing `AdminShell`, `AdminTopBar`, and `AdminBottomNav` exports with the version below. **Keep** `AdminButton`, `AdminField`, `AdminChip`, and `SectionHead` exactly as they are (signatures unchanged).

```tsx
'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Image from 'next/image';

const TABS = [
  { href: '/admin/lich-tran', label: 'Lịch',     icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg> },
  { href: '/admin/ghi-tran',  label: 'Ghi trận', icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><polygon points="5 3 19 12 5 21 5 3"/></svg> },
  { href: '/admin/dia-thu',   label: 'Đĩa thủ',  icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg> },
  { href: '/admin/mua-giai',  label: 'Mùa giải', icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg> },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const isLogin = path === '/admin/login';

  if (isLogin) return <>{children}</>;

  return (
    <div className="flex min-h-screen flex-col bg-paper">
      <AdminTopBar path={path} />
      <div className="mx-auto w-full max-w-screen-xl flex-1 pb-20 lg:pb-0">
        {children}
      </div>
      <AdminBottomNav path={path} />
    </div>
  );
}

function AdminTopBar({ path }: { path: string }) {
  return (
    <div className="sticky top-0 z-10 border-b-2 border-ink-900 bg-paper">
      <div className="mx-auto flex w-full max-w-screen-xl items-center gap-3 px-4 pt-4 pb-3 lg:px-6">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-ink-900 bg-green-500 shadow-[0_2px_0_var(--color-ink-900)]">
          <Image src="/assets/turtle-logo.svg" width={30} height={30} alt="HUC" />
        </div>
        <div className="flex min-w-0 flex-col leading-none">
          <span className="font-display text-[17px] font-black italic tracking-tight text-ink-900">
            HUC<span className="text-green-500">.</span>5v5
          </span>
          <span className="mt-0.5 font-sans text-[10px] font-extrabold uppercase tracking-[0.18em] text-ink-500">
            ADMIN · PORTAL
          </span>
        </div>

        {/* Desktop inline tabs */}
        <nav className="ml-6 hidden items-center gap-2 lg:flex">
          {TABS.map(t => {
            const active = path.startsWith(t.href);
            return (
              <Link
                key={t.href}
                href={t.href}
                className={`flex items-center gap-2 rounded-lg border-2 px-3 py-1.5 no-underline ${
                  active
                    ? 'border-ink-900 bg-green-500 text-white shadow-[0_2px_0_var(--color-ink-900)]'
                    : 'border-transparent text-ink-500 hover:text-ink-900'
                }`}
              >
                {t.icon}
                <span className="font-sans text-[12px] font-extrabold uppercase tracking-tight">
                  {t.label}
                </span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}

function AdminBottomNav({ path }: { path: string }) {
  return (
    <div className="fixed bottom-0 left-0 right-0 z-20 grid grid-cols-4 gap-1 border-t-2 border-ink-900 bg-paper px-2 pt-2.5 pb-5 lg:hidden">
      {TABS.map(t => {
        const active = path.startsWith(t.href);
        return (
          <Link
            key={t.href}
            href={t.href}
            className={`flex flex-col items-center gap-1 rounded-lg border-2 py-1.5 no-underline ${
              active
                ? 'border-ink-900 bg-green-500 text-white shadow-[0_2px_0_var(--color-ink-900)]'
                : 'border-transparent text-ink-500'
            }`}
          >
            {t.icon}
            <span
              className={`font-sans text-[10px] font-extrabold uppercase tracking-tight ${
                active ? 'text-white' : 'text-ink-500'
              }`}
            >
              {t.label}
            </span>
          </Link>
        );
      })}
    </div>
  );
}

// AdminButton, AdminField, AdminChip, SectionHead:
//   KEEP the existing exports from this file verbatim. Do not delete or
//   modify them. Their signatures and bodies stay as-is; only AdminShell,
//   AdminTopBar, and AdminBottomNav above change.
```

**Important:** physically leave the existing `export function AdminButton/AdminField/AdminChip/SectionHead` definitions in the file unchanged. Do not replace them with the comment shown above — the comment is just narration for what's *preserved* below the new shell tree.

Key changes from the previous shell:

1. The container loses the hard `max-w-[480px]` mobile cap; now full-width on mobile, `max-w-screen-xl` (1280px) centered on desktop.
2. `title` and `back` props are removed from `AdminShell`. Callers that previously passed them lose those visual elements — detail pages render their own headers/back-affordances now (covered in Phase D).
3. Desktop adds inline tabs in the top bar (`lg:flex`). Bottom nav is `lg:hidden`.
4. Bottom-nav max-width clamp is gone; it now stretches the full viewport on mobile.

- [ ] **Step 2: Fix call sites that pass `title` or `back`**

```bash
grep -rn '<AdminShell' app components 2>/dev/null
```

For each call site that passes `title="..."` or `back="..."`, remove those props. The detail content in each page will render its own page header (already does in most files; in others — `lich-tran/them/page.tsx`, `lich-tran/[matchdayId]/sua/page.tsx` — keep the inline section heading they already render and remove the prop pass.) `ghi-tran/page.tsx` passes `title="Ghi trận"` — remove it; the page already renders its own `SectionHead`.

- [ ] **Step 3: Type check, smoke test**

```bash
npx tsc --noEmit
npm run dev
```

- At `<1024px`: top brand bar + bottom nav present, no inline tabs.
- At `≥1024px`: top brand bar with inline tabs, no bottom nav, content max-width 1280px centered.
- Active tab highlights correctly when navigating between sections.

Stop the dev server.

- [ ] **Step 4: Commit**

```bash
git add components/admin/AdminShell.tsx app
git -c commit.gpgsign=false commit -m "feat(admin): shell rewrite — top tabs (lg) + bottom nav (mobile), drop title/back props"
```

---

# Phase D — Master-detail per section

## Task 14: ListRail generic component

**Files:**
- Create: `components/admin/ListRail.tsx`

- [ ] **Step 1: Implement**

Create `components/admin/ListRail.tsx`:

```tsx
'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

type AddCTA = { href: string; label: string };

export function ListRail({
  add,
  children,
}: {
  add?: AddCTA;
  children: React.ReactNode;
}) {
  return (
    <aside className="hidden w-80 shrink-0 border-r-2 border-ink-900 bg-paper lg:flex lg:flex-col">
      {add && (
        <div className="border-b border-ink-200 px-3 py-3">
          <Link
            href={add.href}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-ink-900 bg-ink-900 px-3 py-2.5 font-sans text-[13px] font-extrabold tracking-tight text-yellow-500 no-underline shadow-[0_2px_0_var(--color-ink-900)]"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="M12 5v14M5 12h14"/></svg>
            {add.label}
          </Link>
        </div>
      )}
      <div className="flex-1 overflow-y-auto px-2 py-2">{children}</div>
    </aside>
  );
}

export function ListRailItem({
  href,
  active: forcedActive,
  children,
}: {
  href: string;
  active?: boolean;
  children: React.ReactNode;
}) {
  const path = usePathname();
  const active = forcedActive ?? path.startsWith(href);
  return (
    <Link
      href={href}
      className={`mb-1.5 block rounded-xl border-2 px-3 py-2.5 no-underline ${
        active
          ? 'border-ink-900 bg-green-500 text-white shadow-[0_2px_0_var(--color-ink-900)]'
          : 'border-transparent bg-white text-ink-900 hover:border-ink-200'
      }`}
    >
      {children}
    </Link>
  );
}

export function EmptyDetailPane({ children }: { children: React.ReactNode }) {
  return (
    <div className="hidden flex-1 items-center justify-center px-6 py-16 lg:flex">
      <div className="text-center">
        <div className="font-sans text-[12px] font-extrabold uppercase tracking-[0.18em] text-ink-300">
          chưa chọn
        </div>
        <div className="mt-2 font-sans text-[14px] font-bold text-ink-500">
          {children}
        </div>
      </div>
    </div>
  );
}
```

`EmptyDetailPane` is `hidden lg:flex` so it only renders on desktop; on mobile, the list page is the entire view and the empty pane is never shown.

- [ ] **Step 2: Type check + commit**

```bash
npx tsc --noEmit
git add components/admin/ListRail.tsx
git -c commit.gpgsign=false commit -m "feat(admin): ListRail generic master-detail components"
```

---

## Task 15: lich-tran master-detail

**Files:**
- Create: `app/admin/lich-tran/layout.tsx`
- Modify: `app/admin/lich-tran/page.tsx`

- [ ] **Step 1: Add the section layout**

Create `app/admin/lich-tran/layout.tsx`:

```tsx
import { requireAdmin } from '@/lib/auth';
import { getActiveSeason, getMatchdays, getMatchesForMatchday } from '@/lib/db';
import { AdminShell } from '@/components/admin/AdminShell';
import { ListRail, ListRailItem } from '@/components/admin/ListRail';
import { formatMatchdayDateShort } from '@/lib/date';

export const dynamic = 'force-dynamic';

export default async function LichTranLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  const season = getActiveSeason();
  const matchdays = season ? getMatchdays(season.id) : [];

  return (
    <AdminShell>
      <div className="flex">
        <ListRail add={{ href: '/admin/lich-tran/them', label: 'Vòng mới' }}>
          {matchdays.map(m => {
            const matches = getMatchesForMatchday(m.id);
            const done = matches.filter(x => x.status === 'completed').length;
            return (
              <ListRailItem key={m.id} href={`/admin/lich-tran/${m.id}/sua`}>
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 flex-col items-center justify-center rounded-md border-2 border-current bg-white/10 font-num text-[13px] font-black italic leading-none">
                    {m.round_number}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-sans text-[12px] font-extrabold tracking-tight">
                      {formatMatchdayDateShort(m.date)}
                    </div>
                    <div className="mt-0.5 font-sans text-[10px] font-bold opacity-80">
                      {done}/{matches.length} trận
                    </div>
                  </div>
                </div>
              </ListRailItem>
            );
          })}
          {matchdays.length === 0 && (
            <div className="px-3 py-6 text-center font-sans text-[12px] font-medium text-ink-500">
              Chưa có vòng nào.
            </div>
          )}
        </ListRail>
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </AdminShell>
  );
}
```

- [ ] **Step 2: Refactor `page.tsx` for the new layout**

The current `app/admin/lich-tran/page.tsx` wraps its content in `<AdminShell>`. With the layout in place, `<AdminShell>` is rendered by the layout — so `page.tsx` returns the bare inner content. On desktop, when no `[matchdayId]/sua` is selected, the rail covers the list role and the page renders the empty-detail pane. On mobile, the rail is hidden and the page renders the existing card list.

Replace `app/admin/lich-tran/page.tsx` with:

```tsx
import { requireAdmin } from '@/lib/auth';
import { getActiveSeason, getMatchdays, getMatchesForMatchday } from '@/lib/db';
import { AdminChip, SectionHead } from '@/components/admin/AdminShell';
import { EmptyDetailPane } from '@/components/admin/ListRail';
import { formatMatchdayDate, formatMatchdayDateShort } from '@/lib/date';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

export default async function SchedulePage() {
  await requireAdmin();
  const season = getActiveSeason();
  const matchdays = season ? getMatchdays(season.id) : [];
  const upcoming = matchdays.filter(m => m.status === 'upcoming').sort((a, b) => a.round_number - b.round_number);
  const past = matchdays.filter(m => m.status === 'completed').sort((a, b) => b.round_number - a.round_number);

  return (
    <>
      {/* Mobile list — full content, hidden on lg+ where the rail takes over */}
      <div className="px-4 pt-5 lg:hidden">
        <div className="mb-4 flex items-end justify-between">
          <SectionHead
            eyebrow={season ? `MÙA ${season.number} · ${past.length}/${season.total_rounds} VÒNG` : 'CHƯA CÓ MÙA'}
            title="Lịch trận"
          />
          <Link
            href="/admin/lich-tran/them"
            className="flex h-[38px] w-[38px] cursor-pointer items-center justify-center rounded-full border-2 border-ink-900 bg-ink-900 text-yellow-500 shadow-[0_2px_0_var(--color-ink-900)]"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="M12 5v14M5 12h14"/></svg>
          </Link>
        </div>

        {upcoming.length > 0 && (
          <>
            <div className="mb-2.5 font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-500">SẮP TỚI</div>
            {upcoming.slice(0, 1).map(m => (
              <div key={m.id} className="mb-5 rounded-2xl border-2 border-ink-900 bg-green-500 p-4 text-white shadow-[0_4px_0_var(--color-ink-900)]">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-sans text-[9px] font-extrabold uppercase tracking-wider text-ink-900">SẮP TỚI</div>
                    <div className="mt-1.5 font-display text-3xl font-black italic leading-none tracking-tight">Vòng {m.round_number}</div>
                  </div>
                  <Link href={`/admin/lich-tran/${m.id}/sua`} className="cursor-pointer">
                    <AdminChip variant="paper">CHỈNH SỬA</AdminChip>
                  </Link>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2.5">
                  <div>
                    <div className="font-sans text-[9px] font-extrabold uppercase tracking-wider opacity-70">NGÀY</div>
                    <div className="mt-1 font-num text-xl font-extrabold italic leading-none">{formatMatchdayDate(m.date)}</div>
                  </div>
                  <div>
                    <div className="font-sans text-[9px] font-extrabold uppercase tracking-wider opacity-70">GIỜ</div>
                    <div className="mt-1 font-num text-xl font-extrabold italic leading-none">{m.time}</div>
                  </div>
                  <div className="col-span-2">
                    <div className="font-sans text-[9px] font-extrabold uppercase tracking-wider opacity-70">SÂN</div>
                    <div className="mt-1 font-sans text-[15px] font-extrabold">{m.venue}</div>
                  </div>
                </div>
              </div>
            ))}
          </>
        )}

        {past.length > 0 && (
          <>
            <div className="mt-1 mb-2.5 flex items-baseline justify-between">
              <span className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-500">ĐÃ DIỄN RA</span>
              <span className="font-sans text-[11px] font-bold text-ink-500">{past.length} vòng</span>
            </div>
            {past.map(m => {
              const matches = getMatchesForMatchday(m.id);
              return (
                <div key={m.id} className="mb-2.5 flex items-center gap-3 rounded-xl border border-ink-200 bg-white px-3.5 py-3 shadow-[0_2px_0_var(--color-ink-900)]">
                  <div className="flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-lg border-[1.5px] border-ink-200 bg-green-050">
                    <span className="font-sans text-[7px] font-extrabold tracking-wider text-ink-500">VÒNG</span>
                    <span className="font-num text-lg font-black italic leading-none text-ink-900">{m.round_number}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-sans text-sm font-extrabold text-ink-900">{formatMatchdayDateShort(m.date)}</div>
                    <div className="mt-0.5 flex flex-col gap-0.5">
                      {matches.map(mt => (
                        <div key={mt.id} className="flex items-center gap-1.5">
                          <span className="font-sans text-[9px] font-extrabold text-ink-500">T{mt.match_number}</span>
                          <span className="h-2 w-2 rounded-full border-[1.5px] border-ink-900 bg-green-500" />
                          <span className="font-num text-[13px] font-extrabold italic text-ink-700">
                            {mt.green_score ?? '—'}–{mt.red_score ?? '—'}
                          </span>
                          <span className="h-2 w-2 rounded-full border-[1.5px] border-ink-900 bg-red-500" />
                        </div>
                      ))}
                    </div>
                  </div>
                  <AdminChip variant="soft">{matches.filter(mt => mt.status === 'completed').length}/{matches.length}</AdminChip>
                </div>
              );
            })}
          </>
        )}

        {matchdays.length === 0 && (
          <div className="px-5 py-10 text-center font-sans text-sm font-bold text-ink-500">
            Chưa có vòng đấu nào. Nhấn + để tạo mới.
          </div>
        )}
      </div>

      {/* Desktop empty pane */}
      <EmptyDetailPane>Chọn vòng đấu từ danh sách bên trái.</EmptyDetailPane>
    </>
  );
}
```

- [ ] **Step 3: Update the matchday detail page (`[matchdayId]/sua/page.tsx`)**

Open `app/admin/lich-tran/[matchdayId]/sua/page.tsx` and remove the `<AdminShell>` wrapper — the layout now provides it. The page returns the bare inner content. Also pipe the date through the formatter.

Replace the file's body:

```tsx
import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/auth';
import { getMatchday, getMatchesForMatchday, getRoster, getAllPlayers } from '@/lib/db';
import { SectionHead } from '@/components/admin/AdminShell';
import { formatMatchdayDate } from '@/lib/date';
import RosterEditor from './RosterEditor';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

export default async function EditMatchdayPage({ params }: { params: Promise<{ matchdayId: string }> }) {
  await requireAdmin();
  const { matchdayId } = await params;
  const matchday = getMatchday(Number(matchdayId));
  if (!matchday) notFound();

  const matches = getMatchesForMatchday(matchday.id);
  const rosters = matches.map(m => ({ match: m, roster: getRoster(m.id) }));
  const allPlayers = getAllPlayers();

  return (
    <div className="px-4 pt-5 lg:px-6">
      {/* Mobile-only back affordance */}
      <Link href="/admin/lich-tran" className="mb-3 inline-flex items-center gap-1.5 font-sans text-[12px] font-extrabold uppercase tracking-wider text-ink-500 no-underline lg:hidden">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
        Lịch trận
      </Link>
      <SectionHead
        eyebrow={`VÒNG ${matchday.round_number} · ${formatMatchdayDate(matchday.date)}`}
        title="Chỉnh sửa roster"
      />
      <RosterEditor matchday={matchday} rosters={rosters} allPlayers={allPlayers} />
    </div>
  );
}
```

- [ ] **Step 4: Update the create page (`them/page.tsx`)**

Same treatment — remove the `<AdminShell>` wrapper. The form already renders its own heading inside. Just unwrap the outer shell and add a mobile-only back link.

Open `app/admin/lich-tran/them/page.tsx`. Remove the `<AdminShell title="..." back="...">` wrapper (and `import { AdminShell, ... }` reference). Wrap the existing `<div className="px-4 pt-4 md:px-6">` (now `lg:px-6` after Task 12) with a mobile-only back link as the first child of the page output:

```tsx
return (
  <div className="px-4 pt-4 lg:px-6">
    <Link href="/admin/lich-tran" className="mb-3 inline-flex items-center gap-1.5 font-sans text-[12px] font-extrabold uppercase tracking-wider text-ink-500 no-underline lg:hidden">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
      Lịch trận
    </Link>
    {/* existing eyebrow + form */}
  </div>
);
```

(Keep all existing form / picker JSX inside.)

- [ ] **Step 5: Smoke test**

```bash
npm run dev
```

- At `<1024px`, visit `/admin/lich-tran` — full list view (cards). Tap a row → goes to `/.../sua` full-screen with back arrow.
- At `≥1024px`, visit `/admin/lich-tran` — left rail shows matchdays + empty pane. Click rail row → URL changes, right pane renders the editor. Active rail row highlights green.
- Deep link `/admin/lich-tran/<id>/sua` at `≥1024px` — both rail and detail visible.
- Verify `/admin/lich-tran/them` at both widths: form renders, mobile shows back arrow, desktop shows rail.

Stop the dev server.

- [ ] **Step 6: Commit**

```bash
git add app/admin/lich-tran components/admin/ListRail.tsx
git -c commit.gpgsign=false commit -m "feat(admin): lich-tran master-detail layout (rail + URL-driven detail)"
```

---

## Task 16: dia-thu master-detail + new edit page

**Files:**
- Create: `app/admin/dia-thu/layout.tsx`
- Modify: `app/admin/dia-thu/page.tsx`
- Create: `app/admin/dia-thu/[id]/sua/page.tsx`

- [ ] **Step 1: Read the current page**

The current `app/admin/dia-thu/page.tsx` lists players and links each to `/admin/dia-thu/${p.id}/sua`, which today 404s — no such page exists. This task creates the layout, fixes the list page to render bare content (no `<AdminShell>`), and builds the missing edit page.

- [ ] **Step 2: Add the section layout**

Create `app/admin/dia-thu/layout.tsx`:

```tsx
import { requireAdmin } from '@/lib/auth';
import { getAllPlayers } from '@/lib/db';
import { AdminShell, AdminChip } from '@/components/admin/AdminShell';
import { ListRail, ListRailItem } from '@/components/admin/ListRail';

export const dynamic = 'force-dynamic';

const initials = (n: string) => n.split(' ').map(w => w[0]).filter(Boolean).slice(0, 2).join('').toUpperCase();

export default async function DiaThuLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  const players = getAllPlayers();

  return (
    <AdminShell>
      <div className="flex">
        <ListRail add={{ href: '/admin/dia-thu/them', label: 'Đĩa thủ mới' }}>
          {players.map(p => (
            <ListRailItem key={p.id} href={`/admin/dia-thu/${p.id}/sua`}>
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-current bg-yellow-500 font-display text-[11px] font-black italic text-ink-900">
                  {initials(p.name)}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-sans text-[12px] font-extrabold tracking-tight">{p.name}</div>
                  <div className="mt-0.5 font-sans text-[10px] font-bold opacity-80">
                    {p.role}{p.number ? ` · #${p.number}` : ''}
                  </div>
                </div>
                <AdminChip variant={p.gender === 'female' ? 'paper' : 'soft'}>
                  {p.gender === 'female' ? 'NỮ' : 'NAM'}
                </AdminChip>
              </div>
            </ListRailItem>
          ))}
          {players.length === 0 && (
            <div className="px-3 py-6 text-center font-sans text-[12px] font-medium text-ink-500">
              Chưa có đĩa thủ nào.
            </div>
          )}
        </ListRail>
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </AdminShell>
  );
}
```

- [ ] **Step 3: Refactor list page**

Replace `app/admin/dia-thu/page.tsx` with:

```tsx
import { requireAdmin } from '@/lib/auth';
import { getAllPlayers } from '@/lib/db';
import { AdminChip, SectionHead } from '@/components/admin/AdminShell';
import { EmptyDetailPane } from '@/components/admin/ListRail';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

const initials = (n: string) => n.split(' ').map(w => w[0]).filter(Boolean).slice(0, 2).join('').toUpperCase();

export default async function PlayersPage() {
  await requireAdmin();
  const players = getAllPlayers();
  const males = players.filter(p => p.gender === 'male');
  const females = players.filter(p => p.gender === 'female');

  return (
    <>
      <div className="px-4 pt-5 lg:hidden">
        <div className="mb-4 flex items-end justify-between">
          <SectionHead eyebrow="ROSTER" title="Đĩa thủ" />
          <Link href="/admin/dia-thu/them" className="flex h-[38px] w-[38px] cursor-pointer items-center justify-center rounded-full border-2 border-ink-900 bg-ink-900 text-yellow-500 shadow-[0_2px_0_var(--color-ink-900)]">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="M12 5v14M5 12h14"/></svg>
          </Link>
        </div>

        <div className="mb-3.5 flex flex-wrap gap-2">
          <AdminChip variant="ink">TẤT CẢ · {players.length}</AdminChip>
          <AdminChip variant="soft">NAM · {males.length}</AdminChip>
          <AdminChip variant="paper">NỮ · {females.length}</AdminChip>
        </div>

        <div className="overflow-hidden rounded-xl border border-ink-200 bg-white shadow-[0_4px_0_var(--color-ink-900)]">
          {players.map((p, i) => (
            <Link key={p.id} href={`/admin/dia-thu/${p.id}/sua`} className="block no-underline">
              <div className={`flex cursor-pointer items-center gap-3 bg-white px-3.5 py-3 ${i < players.length - 1 ? 'border-b border-ink-100' : ''}`}>
                <span className="inline-flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full border-2 border-ink-900 bg-yellow-500 font-display text-sm font-black italic text-ink-900">{initials(p.name)}</span>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-sans text-sm font-extrabold text-ink-900">{p.name}</div>
                  <div className="mt-0.5 flex items-center gap-1.5 font-sans text-[11px] text-ink-500">
                    {p.number && <span className="font-extrabold tracking-[0.06em]">#{p.number}</span>}
                    {p.number && <span>·</span>}
                    <span className="font-bold tracking-wider">{p.role}</span>
                  </div>
                </div>
                <AdminChip variant={p.gender === 'female' ? 'paper' : 'soft'}>
                  {p.gender === 'female' ? 'NỮ' : 'NAM'}
                </AdminChip>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--color-ink-300)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
              </div>
            </Link>
          ))}
        </div>
      </div>

      <EmptyDetailPane>Chọn đĩa thủ từ danh sách bên trái.</EmptyDetailPane>
    </>
  );
}
```

- [ ] **Step 4: Create the player edit page**

Create `app/admin/dia-thu/[id]/sua/page.tsx`:

```tsx
import { notFound, redirect } from 'next/navigation';
import { requireAdmin } from '@/lib/auth';
import { getPlayer, upsertPlayer } from '@/lib/db';
import { SectionHead, AdminButton, AdminField } from '@/components/admin/AdminShell';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

export default async function EditPlayerPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const player = getPlayer(id);
  if (!player) notFound();

  async function save(formData: FormData) {
    'use server';
    await requireAdmin();
    const name = String(formData.get('name') ?? '').trim();
    const role = String(formData.get('role') ?? 'HANDLER').trim();
    const numberRaw = formData.get('number');
    const number = numberRaw ? Number(numberRaw) : null;
    const gender = formData.get('gender') === 'female' ? 'female' : 'male';
    if (!name) return;
    upsertPlayer({ id, name, gender, role, number });
    redirect(`/admin/dia-thu/${id}/sua`);
  }

  return (
    <div className="px-4 pt-5 lg:px-6">
      <Link href="/admin/dia-thu" className="mb-3 inline-flex items-center gap-1.5 font-sans text-[12px] font-extrabold uppercase tracking-wider text-ink-500 no-underline lg:hidden">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
        Đĩa thủ
      </Link>
      <SectionHead eyebrow={player.gender === 'female' ? 'NỮ' : 'NAM'} title={player.name} />

      <form action={save} className="mt-4 flex max-w-xl flex-col gap-4">
        <AdminField label="TÊN" name="name" defaultValue={player.name} />
        <div className="grid grid-cols-2 gap-3">
          <AdminField label="SỐ ÁO" name="number" type="number" defaultValue={player.number?.toString()} placeholder="—" />
          <AdminField label="VAI TRÒ" name="role" defaultValue={player.role} placeholder="HANDLER / CUTTER" />
        </div>
        <div className="flex flex-col gap-2">
          <label className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-500">GIỚI TÍNH</label>
          <div className="flex gap-2">
            <label className="flex cursor-pointer items-center gap-2 rounded-full border-2 border-ink-900 bg-white px-3.5 py-2 font-sans text-[12px] font-extrabold shadow-[0_2px_0_var(--color-ink-900)] has-[:checked]:bg-green-500 has-[:checked]:text-white">
              <input type="radio" name="gender" value="male" defaultChecked={player.gender === 'male'} className="sr-only" />
              NAM
            </label>
            <label className="flex cursor-pointer items-center gap-2 rounded-full border-2 border-ink-900 bg-white px-3.5 py-2 font-sans text-[12px] font-extrabold shadow-[0_2px_0_var(--color-ink-900)] has-[:checked]:bg-green-500 has-[:checked]:text-white">
              <input type="radio" name="gender" value="female" defaultChecked={player.gender === 'female'} className="sr-only" />
              NỮ
            </label>
          </div>
        </div>
        <div className="mt-3 flex gap-2.5">
          <AdminButton type="submit" variant="primary" size="lg">Lưu</AdminButton>
          <Link href="/admin/dia-thu" className="no-underline">
            <AdminButton variant="ghost" size="lg">Huỷ</AdminButton>
          </Link>
        </div>
      </form>
    </div>
  );
}
```

The server action `save` calls `upsertPlayer`, which already exists in `lib/db.ts`. The `id` is captured in scope and not editable — id changes would orphan stats.

- [ ] **Step 5: Also update them/page.tsx to drop the AdminShell wrap**

Open `app/admin/dia-thu/them/page.tsx`. Read it first — if it wraps content in `<AdminShell>`, remove that wrap (layout provides it now) and add the mobile back link at the top. If it does not wrap in AdminShell, skip this step.

- [ ] **Step 6: Smoke test**

```bash
npm run dev
```

- Mobile width: visit `/admin/dia-thu`. Tap a player. Edit page loads (now 200, not 404). Save changes. Returns to edit page. Verify DB reflects the change.
- Desktop width: visit `/admin/dia-thu`. Rail shows players. Empty pane on right. Click a player. URL changes; edit form renders on right. Rail row highlights.

Stop the dev server.

- [ ] **Step 7: Commit**

```bash
git add app/admin/dia-thu
git -c commit.gpgsign=false commit -m "feat(admin): dia-thu master-detail + new player edit page"
```

---

## Task 17: mua-giai master-detail + season detail page

**Files:**
- Create: `app/admin/mua-giai/layout.tsx`
- Modify: `app/admin/mua-giai/page.tsx`
- Create: `app/admin/mua-giai/[seasonId]/page.tsx`

- [ ] **Step 1: Add the section layout**

Create `app/admin/mua-giai/layout.tsx`:

```tsx
import { requireAdmin } from '@/lib/auth';
import { getAllSeasons } from '@/lib/db';
import { AdminShell, AdminChip } from '@/components/admin/AdminShell';
import { ListRail, ListRailItem } from '@/components/admin/ListRail';

export const dynamic = 'force-dynamic';

export default async function MuaGiaiLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  const seasons = getAllSeasons();

  return (
    <AdminShell>
      <div className="flex">
        <ListRail>
          {seasons.map(s => (
            <ListRailItem key={s.id} href={`/admin/mua-giai/${s.id}`}>
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-md border-2 border-current bg-white/10 font-num text-[15px] font-black italic leading-none">
                  {s.number}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-sans text-[12px] font-extrabold tracking-tight">Mùa {s.number}</div>
                  <div className="mt-0.5 font-sans text-[10px] font-bold opacity-80">{s.total_rounds} vòng</div>
                </div>
                <AdminChip variant={s.is_active ? 'green' : 'paper'}>
                  {s.is_active ? 'ĐANG' : 'LƯU TRỮ'}
                </AdminChip>
              </div>
            </ListRailItem>
          ))}
          {seasons.length === 0 && (
            <div className="px-3 py-6 text-center font-sans text-[12px] font-medium text-ink-500">
              Chưa có mùa nào.
            </div>
          )}
        </ListRail>
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </AdminShell>
  );
}
```

- [ ] **Step 2: Extract season-summary view into `[seasonId]/page.tsx`**

The current `mua-giai/page.tsx` renders both the active-season hero card and the archived list. The detail page renders only the chosen season (active or archived) with its actions.

Create `app/admin/mua-giai/[seasonId]/page.tsx`:

```tsx
import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/auth';
import { getAllSeasons, getMatchdays } from '@/lib/db';
import { AdminChip, SectionHead } from '@/components/admin/AdminShell';
import SeasonActions from '../SeasonActions';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

export default async function SeasonDetailPage({ params }: { params: Promise<{ seasonId: string }> }) {
  await requireAdmin();
  const { seasonId } = await params;
  const id = Number(seasonId);
  const seasons = getAllSeasons();
  const season = seasons.find(s => s.id === id);
  if (!season) notFound();

  const matchdays = getMatchdays(season.id);
  const completed = matchdays.filter(m => m.status === 'completed').length;

  return (
    <div className="px-4 pt-5 lg:px-6">
      <Link href="/admin/mua-giai" className="mb-3 inline-flex items-center gap-1.5 font-sans text-[12px] font-extrabold uppercase tracking-wider text-ink-500 no-underline lg:hidden">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
        Mùa giải
      </Link>
      <SectionHead eyebrow={season.is_active ? 'ĐANG DIỄN RA' : 'ĐÃ LƯU TRỮ'} title={`Mùa ${season.number}`} />

      <div className="relative mb-5 overflow-hidden rounded-2xl border-2 border-ink-900 bg-white p-5 shadow-[0_4px_0_var(--color-ink-900)]">
        <div className="absolute right-3.5 top-3.5">
          <AdminChip variant={season.is_active ? 'green' : 'paper'}>
            {season.is_active ? 'ĐANG' : 'LƯU TRỮ'}
          </AdminChip>
        </div>
        <div className="grid grid-cols-2 gap-1">
          <div>
            <div className="font-num text-2xl font-black italic leading-none text-ink-900">
              {completed}<span className="font-bold text-ink-300">/{season.total_rounds}</span>
            </div>
            <div className="mt-1 font-sans text-[9px] font-extrabold uppercase tracking-wider text-ink-500">VÒNG</div>
          </div>
          <div>
            <div className="font-num text-2xl font-black italic leading-none text-ink-900">{season.started_at ?? '—'}</div>
            <div className="mt-1 font-sans text-[9px] font-extrabold uppercase tracking-wider text-ink-500">BẮT ĐẦU</div>
          </div>
        </div>
        <div className="mt-4">
          <div className="relative h-3.5 overflow-hidden rounded-full border-2 border-ink-900 bg-green-050">
            <div
              className={`absolute inset-y-0 left-0 bg-green-500 ${completed < season.total_rounds ? 'border-r-2 border-ink-900' : ''}`}
              style={{ width: `${Math.min(100, (completed / season.total_rounds) * 100)}%` }}
            />
          </div>
          <div className="mt-1.5 font-sans text-[11px] font-bold text-ink-500">
            {season.is_active ? `Còn ${season.total_rounds - completed} vòng nữa` : `Kết thúc ${season.ended_at ?? '?'}`}
          </div>
        </div>
        {season.is_active && (
          <div className="mt-4">
            <SeasonActions nextNumber={season.number + 1} />
          </div>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Trim list page to just bootstrap + empty pane**

Replace `app/admin/mua-giai/page.tsx` with:

```tsx
import { requireAdmin } from '@/lib/auth';
import { getActiveSeason } from '@/lib/db';
import { redirect } from 'next/navigation';
import { SectionHead } from '@/components/admin/AdminShell';
import { EmptyDetailPane } from '@/components/admin/ListRail';
import SeasonActions from './SeasonActions';

export const dynamic = 'force-dynamic';

export default async function SeasonsPage() {
  await requireAdmin();
  const active = getActiveSeason();

  // If a season exists, auto-redirect to its detail view so the user always
  // lands on something useful at /admin/mua-giai.
  if (active) redirect(`/admin/mua-giai/${active.id}`);

  return (
    <>
      <div className="px-4 pt-5 lg:hidden">
        <SectionHead eyebrow="QUẢN LÝ MÙA" title="Mùa giải" />
        <div className="mb-5 rounded-2xl border-2 border-ink-900 bg-green-500 p-4 text-white shadow-[0_4px_0_var(--color-ink-900)]">
          <div className="font-display text-xl font-black italic leading-none tracking-tight">Khởi động Mùa 1.</div>
          <div className="mt-1 font-sans text-xs font-semibold leading-snug opacity-95">Đặt tên, số vòng, ngày bắt đầu.</div>
          <div className="mt-3"><SeasonActions nextNumber={1} /></div>
        </div>
      </div>
      <EmptyDetailPane>Chưa có mùa nào — khởi động Mùa 1 trên thanh bên.</EmptyDetailPane>
    </>
  );
}
```

The bootstrap-when-empty case stays on the list page because the rail would otherwise be empty too — there's no detail to navigate to.

- [ ] **Step 4: Smoke test**

```bash
npm run dev
```

- Visit `/admin/mua-giai` with an active season — redirects to `/admin/mua-giai/<id>`. Mobile: full-screen detail with back link. Desktop: rail + detail.
- Wipe DB (`rm -f data/huc.db && curl -s http://localhost:3000 > /dev/null` then maybe seed differently). With no active season: list page shows bootstrap CTA.

Stop the dev server.

- [ ] **Step 5: Commit**

```bash
git add app/admin/mua-giai
git -c commit.gpgsign=false commit -m "feat(admin): mua-giai master-detail + extracted season detail page"
```

---

## Task 18: ghi-tran master-detail + extracted form

**Files:**
- Create: `app/admin/ghi-tran/layout.tsx`
- Modify: `app/admin/ghi-tran/page.tsx`
- Create: `app/admin/ghi-tran/[matchId]/page.tsx`

The current `ghi-tran/page.tsx` is a pure picker — it links each open match to `/admin/tran-dau/<id>/track` (the live tracker). The "form" referenced in the spec is the live tracker page itself. Rather than duplicating the tracker, the master-detail view for `ghi-tran` makes `[matchId]/page.tsx` render an in-pane summary + a primary "Bắt đầu" button that navigates to the tracker (which keeps its own client shell — out of scope for layout changes).

- [ ] **Step 1: Add section layout**

Create `app/admin/ghi-tran/layout.tsx`:

```tsx
import { requireAdmin } from '@/lib/auth';
import { getActiveSeason, getMatchesForSeason } from '@/lib/db';
import { AdminShell } from '@/components/admin/AdminShell';
import { ListRail, ListRailItem } from '@/components/admin/ListRail';
import { formatMatchdayDateShort } from '@/lib/date';

export const dynamic = 'force-dynamic';

export default async function GhiTranLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  const season = getActiveSeason();
  const matches = season ? getMatchesForSeason(season.id) : [];
  const open = matches.filter(m => m.status === 'upcoming');

  return (
    <AdminShell>
      <div className="flex">
        <ListRail>
          {open.map(m => (
            <ListRailItem key={m.id} href={`/admin/ghi-tran/${m.id}`}>
              <div className="font-sans text-[12px] font-extrabold tracking-tight">
                Vòng {m.round_number} · Trận {m.match_number}
              </div>
              <div className="mt-0.5 font-sans text-[11px] font-bold opacity-80">
                {formatMatchdayDateShort(m.date)}
              </div>
            </ListRailItem>
          ))}
          {open.length === 0 && (
            <div className="px-3 py-6 text-center font-sans text-[12px] font-medium text-ink-500">
              Không có trận nào đang chờ ghi.
            </div>
          )}
        </ListRail>
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </AdminShell>
  );
}
```

- [ ] **Step 2: Refactor list page**

Replace `app/admin/ghi-tran/page.tsx` with:

```tsx
import { requireAdmin } from '@/lib/auth';
import { getActiveSeason, getMatchesForSeason } from '@/lib/db';
import { AdminButton, SectionHead } from '@/components/admin/AdminShell';
import { EmptyDetailPane } from '@/components/admin/ListRail';
import { formatMatchdayDateShort } from '@/lib/date';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

export default async function GhiTranPage() {
  await requireAdmin();
  const season = getActiveSeason();
  const matches = season ? getMatchesForSeason(season.id) : [];
  const open = matches.filter(m => m.status === 'upcoming');

  return (
    <>
      <div className="px-4 pt-5 lg:hidden">
        <SectionHead eyebrow="LIVE · TRACKER" title="Chọn trận để ghi" />
        {open.length === 0 && (
          <p className="font-sans text-sm font-medium text-ink-500">Không có trận nào đang chờ ghi.</p>
        )}
        <div className="flex flex-col gap-3">
          {open.map(m => (
            <Link key={m.id} href={`/admin/ghi-tran/${m.id}`} className="no-underline">
              <div className="flex items-center justify-between rounded-xl border-2 border-ink-900 bg-white px-4 py-3 shadow-[0_2px_0_var(--color-ink-900)]">
                <div className="flex flex-col">
                  <span className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-500">
                    Vòng {m.round_number} · Trận {m.match_number}
                  </span>
                  <span className="mt-1 font-sans text-[14px] font-bold text-ink-900">
                    {formatMatchdayDateShort(m.date)}
                  </span>
                </div>
                <AdminButton variant="primary" size="md">Mở</AdminButton>
              </div>
            </Link>
          ))}
        </div>
      </div>
      <EmptyDetailPane>Chọn trận từ danh sách bên trái.</EmptyDetailPane>
    </>
  );
}
```

- [ ] **Step 3: Create detail page**

Create `app/admin/ghi-tran/[matchId]/page.tsx`:

```tsx
import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/auth';
import { getMatch, getMatchday } from '@/lib/db';
import { AdminButton, SectionHead } from '@/components/admin/AdminShell';
import { formatMatchdayDate } from '@/lib/date';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

export default async function GhiTranMatchPage({ params }: { params: Promise<{ matchId: string }> }) {
  await requireAdmin();
  const { matchId } = await params;
  const match = getMatch(Number(matchId));
  if (!match) notFound();
  const matchday = getMatchday(match.matchday_id);

  return (
    <div className="px-4 pt-5 lg:px-6">
      <Link href="/admin/ghi-tran" className="mb-3 inline-flex items-center gap-1.5 font-sans text-[12px] font-extrabold uppercase tracking-wider text-ink-500 no-underline lg:hidden">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
        Ghi trận
      </Link>
      <SectionHead
        eyebrow={`VÒNG ${matchday?.round_number ?? '—'} · TRẬN ${match.match_number}`}
        title={matchday ? formatMatchdayDate(matchday.date) : 'Trận'}
      />

      <div className="mt-4 max-w-lg rounded-2xl border-2 border-ink-900 bg-white p-5 shadow-[0_4px_0_var(--color-ink-900)]">
        <div className="font-sans text-[13px] font-bold text-ink-700">
          Trận đã sẵn sàng. Nhấn để mở live tracker và ghi điểm.
        </div>
        <div className="mt-4">
          <Link href={`/admin/tran-dau/${match.id}/track`} className="no-underline">
            <AdminButton variant="primary" size="lg">Bắt đầu ghi</AdminButton>
          </Link>
        </div>
      </div>
    </div>
  );
}
```

The live tracker (`/admin/tran-dau/[matchId]/track`) keeps its own shell — this detail page is just a launch pad on desktop and a redirect-feeling intermediate on mobile.

- [ ] **Step 4: Smoke test**

```bash
npm run dev
```

- Mobile: visit `/admin/ghi-tran`, tap a match → `/admin/ghi-tran/<id>` with back link, "Bắt đầu ghi" launches tracker.
- Desktop: rail of open matches + empty pane. Click row → detail in right pane. Tracker launch unchanged.

Stop the dev server.

- [ ] **Step 5: Commit**

```bash
git add app/admin/ghi-tran
git -c commit.gpgsign=false commit -m "feat(admin): ghi-tran master-detail + tracker launch pad"
```

---

# Phase E — Validation

## Task 19: Manual smoke + cleanup

**Files:** none modified — verification only.

- [ ] **Step 1: Full type check + lint + tests**

```bash
npx tsc --noEmit
npm run lint
npm test
```

Expected: all clean.

- [ ] **Step 2: Build**

```bash
npm run build
```

Expected: build succeeds. Note any warnings.

- [ ] **Step 3: Dev-server smoke checklist**

```bash
npm run dev
```

Walk through every admin route at both `<1024px` and `≥1024px` (use browser devtools responsive mode):

| Route | Mobile checks | Desktop checks |
|---|---|---|
| `/admin/login` | renders, login works | renders, login works |
| `/admin/lich-tran` | full card list, no rail, bottom nav present | left rail + empty pane, top tabs, no bottom nav |
| `/admin/lich-tran/them` | back link, form, pickers all functional | rail + form on right |
| `/admin/lich-tran/<id>/sua` | back link, roster editor | rail (active row highlighted) + editor |
| `/admin/dia-thu` | full list | rail + empty pane |
| `/admin/dia-thu/<id>/sua` | back link, edit form, save works | rail + form |
| `/admin/dia-thu/them` | back link, add form | rail + form |
| `/admin/mua-giai` | bootstrap CTA OR redirect | redirect to detail; rail + detail |
| `/admin/mua-giai/<id>` | back link, detail card | rail + detail |
| `/admin/ghi-tran` | match list | rail + empty pane |
| `/admin/ghi-tran/<id>` | back link, launch pad | rail + launch pad |
| `/admin/tran-dau/<id>/track` | unchanged (out of scope) | unchanged |

Also:
- Public-side `/`, `/tran-dau/<id>`, `/dia-thu/<id>` render formatted matchday dates correctly. Mobile and desktop layouts visually unbroken.
- Tab active state correct when navigating between sections.

- [ ] **Step 4: Confirm Tailwind config didn't regress**

```bash
grep "breakpoint" app/globals.css
```

Expected: no `--breakpoint-md` token. Other tokens (colors, fonts) intact.

- [ ] **Step 5: Cleanup tmp files from earlier testing**

```bash
rm -f data/huc.db.bak-pre-date-migration  # optional — keep if you want a paranoia copy
rm -f lib/__tests__/.tmp-matchday.db
```

- [ ] **Step 6: Final commit (if anything tweaked during smoke)**

If smoke testing surfaced anything, fix and commit:

```bash
git add -A
git -c commit.gpgsign=false commit -m "chore(admin): post-rework smoke fixes"
```

If nothing changed, skip.

- [ ] **Step 7: Tag the work**

```bash
git log --oneline -20
```

Confirm the commit chain reflects the phases:

1. `feat(date): add DD/MM/YYYY helpers + Vietnamese weekday formatter`
2. `feat(db): assert DD/MM/YYYY + HH:MM format on matchday insert`
3. `feat(scripts): legacy matchday date inference (pure fn + tests)`
4. `feat(scripts): runnable migrate:dates script + tsx devdep`
5. `feat(seed): emit matchday dates in DD/MM/YYYY`
6. `refactor(date): route every matchday.date render through formatter helpers`
7. `feat(venues): hardcoded preset list (placeholder, confirm w/ user)`
8. `feat(admin): VenuePicker — radio chips from preset list`
9. `feat(admin): TimePicker — preset chips + manual entry`
10. `feat(admin): DatePicker — popover calendar w/ Vietnamese weekdays`
11. `feat(admin): wire DatePicker/TimePicker/VenuePicker into matchday create form`
12. `refactor(admin): drop custom --breakpoint-md, swap md: → lg: in admin code`
13. `feat(admin): shell rewrite — top tabs (lg) + bottom nav (mobile), drop title/back props`
14. `feat(admin): ListRail generic master-detail components`
15. `feat(admin): lich-tran master-detail layout (rail + URL-driven detail)`
16. `feat(admin): dia-thu master-detail + new player edit page`
17. `feat(admin): mua-giai master-detail + extracted season detail page`
18. `feat(admin): ghi-tran master-detail + tracker launch pad`

---

## Open items (not blockers)

- Confirm venue list contents with user. One-line edit to `lib/venues.ts` after the fact.
- Public-side responsive untouched; if public-side `md:` styling looks different post-tokens-drop, that's an unrelated audit.
- Tracker shell remains separate. Future work could unify if a single admin chrome is desired across tracking + portal.
