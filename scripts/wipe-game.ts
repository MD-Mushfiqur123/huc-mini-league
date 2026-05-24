/**
 * Wipe all live-tracker data for one game (match).
 *
 * Usage:
 *   tsx scripts/wipe-game.ts <matchId> [--yes]
 *   npm run wipe:game -- <matchId> [--yes]
 *
 * Resets:
 *   - point_events rows for the match (full delete)
 *   - player_match stat counters (g, a, b, ta, d, stl, pp, c) zeroed; roster + team kept
 *   - matches.green_score / red_score → NULL
 *   - matches.status → 'upcoming'
 *   - matches.has_point_log → 0
 *
 * Does NOT touch:
 *   - matchday status / dates
 *   - season aggregates (derived from matches, recompute on read)
 *   - IndexedDB on any scorekeeper device — clear that manually via the
 *     browser if a stale outbox would re-POST stale points.
 */
import path from 'path';
import Database from 'better-sqlite3';

const DB_PATH = process.env.HUC_DB_PATH ?? path.join(process.cwd(), 'data', 'huc.db');

function main() {
  const args = process.argv.slice(2);
  const idArg = args.find(a => !a.startsWith('--'));
  const autoYes = args.includes('--yes') || args.includes('-y');

  if (!idArg) {
    console.error('usage: tsx scripts/wipe-game.ts <matchId> [--yes]');
    process.exit(1);
  }
  const matchId = Number(idArg);
  if (!Number.isInteger(matchId) || matchId <= 0) {
    console.error(`invalid match id: ${idArg}`);
    process.exit(1);
  }

  const db = new Database(DB_PATH);
  db.pragma('foreign_keys = ON');

  const match = db.prepare(`
    SELECT m.id, m.match_number, m.green_score, m.red_score, m.status,
           md.week_number, md.date, s.number AS season_number
    FROM matches m
    JOIN matchdays md ON md.id = m.matchday_id
    JOIN seasons s    ON s.id  = md.season_id
    WHERE m.id = ?
  `).get(matchId) as
    | { id: number; match_number: number; green_score: number | null; red_score: number | null; status: string; week_number: number; date: string; season_number: number }
    | undefined;

  if (!match) {
    console.error(`match ${matchId} not found`);
    process.exit(1);
  }

  const pointCount = (db.prepare(`SELECT COUNT(*) AS n FROM point_events WHERE match_id = ?`).get(matchId) as { n: number }).n;
  const rosterCount = (db.prepare(`SELECT COUNT(*) AS n FROM player_match WHERE match_id = ?`).get(matchId) as { n: number }).n;

  console.log(`Target: season ${match.season_number} · week ${match.week_number} · game ${match.match_number} · match_id=${match.id}`);
  console.log(`  date: ${match.date}`);
  console.log(`  current: status=${match.status}  score=${match.green_score ?? '—'}–${match.red_score ?? '—'}`);
  console.log(`  ${pointCount} point_events · ${rosterCount} player_match rows`);

  if (pointCount === 0 && match.status === 'upcoming' && match.green_score === null && match.red_score === null) {
    const allZero = (db.prepare(`
      SELECT COUNT(*) AS n FROM player_match
      WHERE match_id = ? AND (g+a+b+ta+d+stl+pp+c) > 0
    `).get(matchId) as { n: number }).n === 0;
    if (allZero) {
      console.log('Already clean — nothing to wipe.');
      db.close();
      return;
    }
  }

  if (!autoYes) {
    console.log('\nPass --yes to actually wipe. Aborting.');
    db.close();
    return;
  }

  const tx = db.transaction(() => {
    db.prepare(`DELETE FROM point_events WHERE match_id = ?`).run(matchId);
    db.prepare(`
      UPDATE player_match
      SET g = 0, a = 0, b = 0, ta = 0, d = 0, stl = 0, pp = 0, c = 0
      WHERE match_id = ?
    `).run(matchId);
    db.prepare(`
      UPDATE matches
      SET green_score = NULL, red_score = NULL, status = 'upcoming', has_point_log = 0
      WHERE id = ?
    `).run(matchId);
  });
  tx();

  console.log(`Wiped match ${matchId}.`);
  db.close();
}

main();
