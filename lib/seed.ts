// Run once to seed sample data. Execute via: npx ts-node lib/seed.ts
// Or call seedIfEmpty() on first load.
import { getDb, createSeason, upsertPlayer, createMatchday, saveMatchdayResults, getActiveSeason } from './db';

export function seedIfEmpty() {
  const db = getDb();
  const count = (db.prepare('SELECT COUNT(*) as c FROM players').get() as { c: number }).c;
  if (count > 0) return;

  const season = createSeason(1, 8);

  const players = [
    { name: 'Quang Nguyễn Trân', role: 'HANDLER', number: 11 },
    { name: 'Linh Phạm',         role: 'CUTTER',  number: 7  },
    { name: 'Minh Đặng',         role: 'CUTTER',  number: 9  },
    { name: 'An Hoàng',          role: 'HANDLER', number: 3  },
    { name: 'Hiếu Vũ',           role: 'HANDLER', number: 22 },
    { name: 'Thảo Lê',           role: 'CUTTER',  number: 14 },
    { name: 'Đức Trần',          role: 'HANDLER', number: 4  },
    { name: 'Mai Bùi',           role: 'CUTTER',  number: 8  },
    { name: 'Tuấn Lý',           role: 'HANDLER', number: 17 },
    { name: 'Hương Phan',        role: 'CUTTER',  number: 6  },
  ];

  players.forEach(p => upsertPlayer({ ...p, status: 'active' }));

  // Round 1: Green 13–5
  const r1 = createMatchday({ season_id: season.id, round_number: 1, date: 'T7, 28/10', time: '17:00', venue: 'Sân Hồ Tây', notes: null });
  saveMatchdayResults(r1.id, 13, 5, 'quang-nguyen-tran', [
    { player_id: 'quang-nguyen-tran', team: 'green', g: 7,  a: 4,  b: 2, d: 3, t: 1, stl: 0, pp: 14, is_mvp: true  },
    { player_id: 'linh-pham',         team: 'green', g: 3,  a: 5,  b: 0, d: 1, t: 2, stl: 0, pp: 12, is_mvp: false },
    { player_id: 'minh-dang',         team: 'green', g: 3,  a: 2,  b: 1, d: 1, t: 1, stl: 0, pp: 12, is_mvp: false },
    { player_id: 'an-hoang',          team: 'red',   g: 2,  a: 2,  b: 0, d: 1, t: 2, stl: 1, pp: 13, is_mvp: false },
    { player_id: 'hieu-vu',           team: 'red',   g: 1,  a: 3,  b: 1, d: 2, t: 1, stl: 0, pp: 12, is_mvp: false },
    { player_id: 'thao-le',           team: 'red',   g: 1,  a: 1,  b: 1, d: 2, t: 1, stl: 0, pp: 10, is_mvp: false },
    { player_id: 'duc-tran',          team: 'green', g: 0,  a: 2,  b: 1, d: 1, t: 1, stl: 0, pp: 12, is_mvp: false },
    { player_id: 'mai-bui',           team: 'red',   g: 1,  a: 1,  b: 1, d: 3, t: 1, stl: 0, pp: 10, is_mvp: false },
    { player_id: 'tuan-ly',           team: 'green', g: 2,  a: 1,  b: 0, d: 1, t: 2, stl: 1, pp: 11, is_mvp: false },
    { player_id: 'huong-phan',        team: 'red',   g: 0,  a: 1,  b: 0, d: 2, t: 2, stl: 1, pp: 10, is_mvp: false },
  ]);

  // Round 2: Green 13–10
  const r2 = createMatchday({ season_id: season.id, round_number: 2, date: 'T7, 04/11', time: '17:00', venue: 'Sân Hồ Tây', notes: null });
  saveMatchdayResults(r2.id, 13, 10, 'minh-dang', [
    { player_id: 'quang-nguyen-tran', team: 'red',   g: 6,  a: 3,  b: 1, d: 2, t: 2, stl: 1, pp: 16, is_mvp: false },
    { player_id: 'linh-pham',         team: 'red',   g: 5,  a: 4,  b: 1, d: 1, t: 2, stl: 1, pp: 14, is_mvp: false },
    { player_id: 'minh-dang',         team: 'green', g: 6,  a: 3,  b: 2, d: 2, t: 1, stl: 0, pp: 14, is_mvp: true  },
    { player_id: 'an-hoang',          team: 'green', g: 4,  a: 5,  b: 1, d: 1, t: 3, stl: 1, pp: 15, is_mvp: false },
    { player_id: 'hieu-vu',           team: 'green', g: 3,  a: 5,  b: 1, d: 2, t: 3, stl: 0, pp: 14, is_mvp: false },
    { player_id: 'thao-le',           team: 'green', g: 4,  a: 2,  b: 1, d: 2, t: 2, stl: 1, pp: 13, is_mvp: false },
    { player_id: 'duc-tran',          team: 'red',   g: 4,  a: 4,  b: 0, d: 2, t: 3, stl: 1, pp: 13, is_mvp: false },
    { player_id: 'mai-bui',           team: 'red',   g: 4,  a: 3,  b: 2, d: 4, t: 2, stl: 0, pp: 13, is_mvp: false },
    { player_id: 'tuan-ly',           team: 'green', g: 4,  a: 4,  b: 1, d: 1, t: 5, stl: 2, pp: 15, is_mvp: false },
    { player_id: 'huong-phan',        team: 'red',   g: 3,  a: 2,  b: 1, d: 3, t: 2, stl: 1, pp: 13, is_mvp: false },
  ]);

  // Round 3: Green 13–11
  const r3 = createMatchday({ season_id: season.id, round_number: 3, date: 'T7, 11/11', time: '17:00', venue: 'Sân Hồ Tây', notes: null });
  saveMatchdayResults(r3.id, 13, 11, 'linh-pham', [
    { player_id: 'quang-nguyen-tran', team: 'green', g: 10, a: 4,  b: 1, d: 2, t: 0, stl: 0, pp: 18, is_mvp: false },
    { player_id: 'linh-pham',         team: 'green', g: 8,  a: 6,  b: 2, d: 2, t: 2, stl: 1, pp: 17, is_mvp: true  },
    { player_id: 'minh-dang',         team: 'red',   g: 6,  a: 3,  b: 1, d: 3, t: 2, stl: 0, pp: 15, is_mvp: false },
    { player_id: 'an-hoang',          team: 'red',   g: 7,  a: 5,  b: 1, d: 2, t: 3, stl: 1, pp: 17, is_mvp: false },
    { player_id: 'hieu-vu',           team: 'red',   g: 6,  a: 7,  b: 1, d: 2, t: 3, stl: 1, pp: 17, is_mvp: false },
    { player_id: 'thao-le',           team: 'green', g: 7,  a: 4,  b: 2, d: 4, t: 3, stl: 1, pp: 15, is_mvp: false },
    { player_id: 'duc-tran',          team: 'red',   g: 4,  a: 6,  b: 1, d: 2, t: 2, stl: 1, pp: 15, is_mvp: false },
    { player_id: 'mai-bui',           team: 'green', g: 5,  a: 3,  b: 2, d: 4, t: 2, stl: 1, pp: 15, is_mvp: false },
    { player_id: 'tuan-ly',           team: 'red',   g: 5,  a: 4,  b: 0, d: 1, t: 5, stl: 1, pp: 16, is_mvp: false },
    { player_id: 'huong-phan',        team: 'green', g: 4,  a: 2,  b: 1, d: 2, t: 2, stl: 0, pp: 14, is_mvp: false },
  ]);

  // Round 4 upcoming
  createMatchday({ season_id: season.id, round_number: 4, date: 'T7, 18/11', time: '17:00', venue: 'Sân Hồ Tây', notes: null });
}
