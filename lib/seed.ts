import { getDb, createSeason, activateSeason, upsertPlayer, createMatchdayWithMatches, bulkSeedMatchResults } from './db';

type SeedStat = { player: string; team: 'green' | 'red'; g: number; a: number; b: number; ta: number; d: number; stl: number; pp: number };

export function seedIfEmpty() {
  const db = getDb();
  const count = (db.prepare('SELECT COUNT(*) as c FROM players').get() as { c: number }).c;
  if (count > 0) return;

  const draft = createSeason({ total_weeks: 8, games_per_week: 2 });
  const season = activateSeason(draft.id);

  const players = [
    { name: 'Quang Nguyễn Trân', gender: 'male'   as const, role: 'HANDLER', number: 11 },
    { name: 'Linh Phạm',         gender: 'female' as const, role: 'CUTTER',  number: 7  },
    { name: 'Minh Đặng',         gender: 'male'   as const, role: 'CUTTER',  number: 9  },
    { name: 'An Hoàng',          gender: 'male'   as const, role: 'HANDLER', number: 3  },
    { name: 'Hiếu Vũ',           gender: 'male'   as const, role: 'HANDLER', number: 22 },
    { name: 'Thảo Lê',           gender: 'female' as const, role: 'CUTTER',  number: 14 },
    { name: 'Đức Trần',          gender: 'male'   as const, role: 'HANDLER', number: 4  },
    { name: 'Mai Bùi',           gender: 'female' as const, role: 'CUTTER',  number: 8  },
    { name: 'Tuấn Lý',           gender: 'male'   as const, role: 'HANDLER', number: 17 },
    { name: 'Hương Phan',        gender: 'female' as const, role: 'CUTTER',  number: 6  },
  ];

  const playerRecords = players.map(p => upsertPlayer(p));
  const idByName = new Map(playerRecords.map(p => [p.name, p.id]));
  const pid = (name: string) => idByName.get(name)!;

  function buildStats(rows: SeedStat[]) {
    return rows.map(r => ({
      player_id: pid(r.player),
      team: r.team, g: r.g, a: r.a, b: r.b, ta: r.ta, d: r.d, stl: r.stl, pp: r.pp,
    }));
  }

  // Round 1: two matches per matchday
  const r1 = createMatchdayWithMatches(
    { season_id: season.id, week_number: 1, date: '28/10/2026', time: '17:00', venue: 'Sân Hồ Tây', notes: null },
  );
  bulkSeedMatchResults(r1.matches[0].id, 13, 5, buildStats([
    { player: 'Quang Nguyễn Trân', team: 'green', g: 4, a: 2, b: 1, ta: 1, d: 1, stl: 0, pp: 8 },
    { player: 'Linh Phạm',         team: 'green', g: 2, a: 3, b: 0, ta: 1, d: 1, stl: 0, pp: 7 },
    { player: 'Minh Đặng',         team: 'green', g: 2, a: 1, b: 1, ta: 1, d: 0, stl: 0, pp: 7 },
    { player: 'Đức Trần',          team: 'green', g: 0, a: 1, b: 1, ta: 0, d: 1, stl: 0, pp: 7 },
    { player: 'Tuấn Lý',           team: 'green', g: 1, a: 1, b: 0, ta: 1, d: 0, stl: 1, pp: 6 },
    { player: 'An Hoàng',          team: 'red',   g: 1, a: 1, b: 0, ta: 1, d: 1, stl: 1, pp: 7 },
    { player: 'Hiếu Vũ',           team: 'red',   g: 1, a: 2, b: 1, ta: 1, d: 1, stl: 0, pp: 7 },
    { player: 'Thảo Lê',           team: 'red',   g: 1, a: 1, b: 1, ta: 1, d: 1, stl: 0, pp: 6 },
    { player: 'Mai Bùi',           team: 'red',   g: 1, a: 1, b: 1, ta: 1, d: 1, stl: 0, pp: 6 },
    { player: 'Hương Phan',        team: 'red',   g: 0, a: 1, b: 0, ta: 1, d: 1, stl: 1, pp: 6 },
  ]));
  bulkSeedMatchResults(r1.matches[1].id, 13, 10, buildStats([
    { player: 'Quang Nguyễn Trân', team: 'red',   g: 3, a: 2, b: 1, ta: 1, d: 1, stl: 1, pp: 10 },
    { player: 'Linh Phạm',         team: 'red',   g: 2, a: 2, b: 1, ta: 1, d: 1, stl: 1, pp: 9 },
    { player: 'Hiếu Vũ',           team: 'green', g: 3, a: 2, b: 1, ta: 1, d: 1, stl: 0, pp: 9 },
    { player: 'An Hoàng',          team: 'green', g: 3, a: 2, b: 1, ta: 1, d: 1, stl: 1, pp: 10 },
    { player: 'Mai Bùi',           team: 'red',   g: 2, a: 1, b: 1, ta: 1, d: 1, stl: 0, pp: 8 },
    { player: 'Minh Đặng',         team: 'green', g: 3, a: 1, b: 1, ta: 1, d: 1, stl: 0, pp: 9 },
    { player: 'Thảo Lê',           team: 'green', g: 2, a: 2, b: 1, ta: 1, d: 1, stl: 1, pp: 8 },
    { player: 'Đức Trần',          team: 'red',   g: 1, a: 2, b: 0, ta: 1, d: 1, stl: 1, pp: 8 },
    { player: 'Tuấn Lý',           team: 'green', g: 2, a: 1, b: 1, ta: 1, d: 1, stl: 1, pp: 9 },
    { player: 'Hương Phan',        team: 'red',   g: 2, a: 1, b: 1, ta: 1, d: 1, stl: 1, pp: 8 },
  ]));

  // Round 2: two matches
  const r2 = createMatchdayWithMatches(
    { season_id: season.id, week_number: 2, date: '04/11/2026', time: '17:00', venue: 'Sân Hồ Tây', notes: null },
  );
  bulkSeedMatchResults(r2.matches[0].id, 13, 8, buildStats([
    { player: 'Linh Phạm',         team: 'green', g: 4, a: 3, b: 1, ta: 1, d: 1, stl: 1, pp: 9 },
    { player: 'An Hoàng',          team: 'green', g: 3, a: 2, b: 0, ta: 1, d: 1, stl: 1, pp: 9 },
    { player: 'Mai Bùi',           team: 'green', g: 2, a: 2, b: 1, ta: 1, d: 1, stl: 0, pp: 8 },
    { player: 'Hương Phan',        team: 'green', g: 2, a: 2, b: 1, ta: 1, d: 1, stl: 0, pp: 8 },
    { player: 'Quang Nguyễn Trân', team: 'green', g: 2, a: 2, b: 1, ta: 1, d: 1, stl: 0, pp: 9 },
    { player: 'Minh Đặng',         team: 'red',   g: 2, a: 2, b: 1, ta: 1, d: 1, stl: 1, pp: 8 },
    { player: 'Hiếu Vũ',           team: 'red',   g: 2, a: 2, b: 1, ta: 1, d: 1, stl: 0, pp: 8 },
    { player: 'Thảo Lê',           team: 'red',   g: 2, a: 1, b: 1, ta: 1, d: 1, stl: 1, pp: 7 },
    { player: 'Đức Trần',          team: 'red',   g: 1, a: 2, b: 0, ta: 1, d: 1, stl: 1, pp: 7 },
    { player: 'Tuấn Lý',           team: 'red',   g: 1, a: 1, b: 1, ta: 1, d: 1, stl: 1, pp: 7 },
  ]));
  bulkSeedMatchResults(r2.matches[1].id, 11, 13, buildStats([
    { player: 'Quang Nguyễn Trân', team: 'red',   g: 4, a: 3, b: 1, ta: 1, d: 0, stl: 0, pp: 10 },
    { player: 'Linh Phạm',         team: 'red',   g: 3, a: 3, b: 1, ta: 1, d: 1, stl: 1, pp: 9 },
    { player: 'Minh Đặng',         team: 'red',   g: 3, a: 2, b: 1, ta: 1, d: 1, stl: 0, pp: 9 },
    { player: 'An Hoàng',          team: 'red',   g: 2, a: 2, b: 0, ta: 1, d: 1, stl: 1, pp: 9 },
    { player: 'Hiếu Vũ',           team: 'red',   g: 1, a: 3, b: 1, ta: 1, d: 1, stl: 0, pp: 9 },
    { player: 'Mai Bùi',           team: 'green', g: 3, a: 2, b: 1, ta: 1, d: 1, stl: 0, pp: 8 },
    { player: 'Thảo Lê',           team: 'green', g: 3, a: 1, b: 1, ta: 1, d: 1, stl: 1, pp: 8 },
    { player: 'Hương Phan',        team: 'green', g: 2, a: 1, b: 1, ta: 1, d: 1, stl: 1, pp: 7 },
    { player: 'Đức Trần',          team: 'green', g: 2, a: 2, b: 0, ta: 1, d: 1, stl: 1, pp: 8 },
    { player: 'Tuấn Lý',           team: 'green', g: 1, a: 1, b: 0, ta: 1, d: 1, stl: 1, pp: 7 },
  ]));

  // Round 3: upcoming with empty matches
  createMatchdayWithMatches(
    { season_id: season.id, week_number: 3, date: '11/11/2026', time: '17:00', venue: 'Sân Hồ Tây', notes: null },
  );
}
