import Database from 'better-sqlite3';
import path from 'path';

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

if (typeof require !== 'undefined' && require.main === module) {
  const dbPath = process.env.HUC_DB_PATH ?? path.join(process.cwd(), 'data', 'huc.db');
  console.log(`→ migrating ${dbPath}`);
  console.log('  (backup first: cp data/huc.db data/huc.db.bak-$(date +%Y%m%d))');
  const summary = runMigration(dbPath);
  console.log(`✓ migrated ${summary.migrated} / skipped ${summary.skipped} / failed ${summary.failed}`);
  process.exit(summary.failed > 0 ? 1 : 0);
}
