import fs from 'fs';
import path from 'path';
import {
  createSeason,
  activateSeason,
  upsertPlayer,
  createMatchdayWithMatches,
} from '../lib/db';

const DB_PATH = process.env.HUC_DB_PATH ?? path.join(process.cwd(), 'data', 'huc.db');

function wipeDb() {
  for (const suffix of ['', '-wal', '-shm']) {
    const file = DB_PATH + suffix;
    if (fs.existsSync(file)) {
      fs.unlinkSync(file);
      console.log(`removed ${file}`);
    }
  }
}

function addDays(ddmmyyyy: string, days: number): string {
  const [dd, mm, yyyy] = ddmmyyyy.split('/').map(Number);
  const d = new Date(Date.UTC(yyyy, mm - 1, dd));
  d.setUTCDate(d.getUTCDate() + days);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;
}

function main() {
  wipeDb();

  const TOTAL_WEEKS = 5;
  const GAMES_PER_WEEK = 2;
  const FIRST_SATURDAY = '30/05/2026';
  const PLAYER_COUNT = 20;

  const draft = createSeason({
    total_weeks: TOTAL_WEEKS,
    games_per_week: GAMES_PER_WEEK,
    planned_start_date: FIRST_SATURDAY,
  });
  const season = activateSeason(draft.id);
  console.log(`season ${season.number} activated (id=${season.id})`);

  for (let i = 1; i <= PLAYER_COUNT; i++) {
    const gender = i % 2 === 0 ? 'female' : 'male';
    const role = i % 2 === 0 ? 'CUTTER' : 'HANDLER';
    upsertPlayer({ name: `Test${i}`, gender, role, number: i });
  }
  console.log(`seeded ${PLAYER_COUNT} players (10 male, 10 female)`);

  for (let week = 1; week <= TOTAL_WEEKS; week++) {
    const date = addDays(FIRST_SATURDAY, (week - 1) * 7);
    const { matchday, matches } = createMatchdayWithMatches({
      season_id: season.id,
      week_number: week,
      date,
      time: '17:00',
      venue: 'Sân Hồ Tây',
      notes: null,
    });
    console.log(`week ${week} (${date}) → matchday=${matchday.id}, matches=${matches.map(m => m.id).join(',')}`);
  }

  console.log('done');
}

main();
