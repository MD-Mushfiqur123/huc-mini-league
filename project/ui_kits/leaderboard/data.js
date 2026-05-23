// HUC hat-style mini league — 2 teams only. Players are drawn into a different
// team each matchday, so individual stats are the focus. Each player carries a
// per-team appearance count for context, but no fixed team affiliation.
//
// Ultimate-specific terms stay English (Goals, Assists, Drops, Turnovers,
// Stalls, Blocks, Points Played, Handler, Cutter). All other UI copy is in
// Vietnamese.

window.HUC_DATA = {
  league: {
    name: 'HUC 5v5 - King and Queen League',
    season: 'Mùa 3',                  // Season 3
    matchday: 4,
    of: 8,
    nextDate: 'T7, 22/11 · 17:00',     // Saturday 22 Nov
    venue: 'Sân Hồ Tây',
  },
  // Two-team hat league: just Green vs Red. Teams have no names or logos —
  // the TURTLE mark represents the whole site, not a team.
  teams: [
    { id: 'green', color: '#74BB01' },
    { id: 'red',   color: '#E5342B' },
  ],
  // Players — no fixed team. `apps` = per-team appearances over the season.
  // `b` = blocks (positive defensive stat).
  // `d` = drops (negative offensive stat — failed catches).
  // `pd` = sum of (team_pts − opp_pts) across the player's games (point differential).
  // `lastRank` = the player's rank at end of the PREVIOUS matchday — used by the
  // leaderboard to draw rank-movement arrows next to the current rank.
  //   currentRank < lastRank  → climbed (▲)
  //   currentRank > lastRank  → dropped (▼)
  //   equal                    → unchanged (—)
  // Season Score is derived: pd/2 + A + G + B − (T + D)/2 − STL
  players: [
    { id: 'quang', name: 'Quang Nguyễn Trân', role: 'HANDLER', num: 11, gp: 4, g: 28, a: 14, b: 5, d: 9,  t: 4,  stl: 1, pp: 62, pd:  12, streak: 'W3', mvps: 2, lastRank:  1, apps: { green: 3, red: 1 } },
    { id: 'linh',  name: 'Linh Phạm',         role: 'CUTTER',  num: 7,  gp: 4, g: 22, a: 19, b: 3, d: 5,  t: 7,  stl: 2, pp: 58, pd:   5, streak: 'W2', mvps: 1, lastRank:  5, apps: { green: 2, red: 2 } },
    { id: 'minh',  name: 'Minh Đặng',         role: 'CUTTER',  num: 9,  gp: 4, g: 21, a: 11, b: 4, d: 7,  t: 5,  stl: 0, pp: 56, pd:  13, streak: 'W3', mvps: 1, lastRank:  2, apps: { green: 3, red: 1 } },
    { id: 'an',    name: 'An Hoàng',          role: 'HANDLER', num: 3,  gp: 4, g: 19, a: 18, b: 2, d: 4,  t: 9,  stl: 3, pp: 61, pd:  -5, streak: 'L1', mvps: 1, lastRank:  3, apps: { green: 1, red: 3 } },
    { id: 'hieu',  name: 'Hiếu Vũ',           role: 'HANDLER', num: 22, gp: 4, g: 14, a: 21, b: 3, d: 6,  t: 8,  stl: 1, pp: 60, pd:   4, streak: 'W1', mvps: 0, lastRank:  6, apps: { green: 2, red: 2 } },
    { id: 'thao',  name: 'Thảo Lê',           role: 'CUTTER',  num: 14, gp: 4, g: 17, a: 9,  b: 4, d: 8,  t: 6,  stl: 2, pp: 54, pd:   2, streak: 'L1', mvps: 0, lastRank:  4, apps: { green: 2, red: 2 } },
    { id: 'duc',   name: 'Đức Trần',          role: 'HANDLER', num: 4,  gp: 4, g: 11, a: 16, b: 2, d: 5,  t: 7,  stl: 2, pp: 57, pd:  11, streak: 'W3', mvps: 0, lastRank:  8, apps: { green: 3, red: 1 } },
    { id: 'mai',   name: 'Mai Bùi',           role: 'CUTTER',  num: 8,  gp: 4, g: 15, a: 10, b: 5, d: 11, t: 5,  stl: 1, pp: 55, pd:  -2, streak: 'W2', mvps: 0, lastRank:  7, apps: { green: 1, red: 3 } },
    { id: 'tuan',  name: 'Tuấn Lý',           role: 'HANDLER', num: 17, gp: 4, g: 13, a: 12, b: 1, d: 3,  t: 12, stl: 4, pp: 59, pd:  -3, streak: 'L4', mvps: 0, lastRank: 11, apps: { green: 2, red: 2 } },
    { id: 'huong', name: 'Hương Phan',        role: 'CUTTER',  num: 6,  gp: 4, g: 12, a: 8,  b: 2, d: 7,  t: 6,  stl: 2, pp: 52, pd:   3, streak: 'L1', mvps: 0, lastRank:  9, apps: { green: 2, red: 2 } },
    { id: 'nam',   name: 'Nam Đỗ',            role: 'CUTTER',  num: 19, gp: 4, g: 14, a: 6,  b: 1, d: 4,  t: 10, stl: 3, pp: 53, pd:  -8, streak: 'L2', mvps: 0, lastRank: 10, apps: { green: 1, red: 3 } },
    { id: 'huy',   name: 'Huy Ngô',           role: 'HANDLER', num: 2,  gp: 4, g: 9,  a: 11, b: 0, d: 2,  t: 9,  stl: 3, pp: 51, pd: -10, streak: 'L3', mvps: 0, lastRank: 12, apps: { green: 1, red: 3 } },
  ],
  // Games — every game is Green vs Red. Squads change each matchday.
  games: [
    { id: 'g4', md: 4, date: 'T7, 18/11', home: 'green', away: 'red', hs: 13, as: 8,  mvp: 'quang',
      note: 'Quang ghi 5 goals dẫn dắt Green' },
    { id: 'g3', md: 3, date: 'T7, 11/11', home: 'green', away: 'red', hs: 13, as: 11, mvp: 'linh',
      note: 'Linh ghi điểm quyết định bằng cú layout' },
    { id: 'g2', md: 2, date: 'T7, 04/11', home: 'green', away: 'red', hs: 13, as: 10, mvp: 'minh',
      note: 'Minh: 6G, 3A — kiểm soát hoàn toàn end zone' },
    { id: 'g1', md: 1, date: 'T7, 28/10', home: 'green', away: 'red', hs: 13, as: 5,  mvp: 'quang',
      note: 'Trận mở màn — Green áp đảo từ đầu' },
  ],
  // Per-player game log — which team they played for, what they did.
  // Each entry includes b (blocks) and per-game score is computed at render.
  playerLogs: {
    quang: [
      { md: 1, team: 'green', vs: 'red',   result: 'W', score: '13–5',  teamPts: 13, oppPts: 5,  g: 7, a: 4, b: 2, d: 3, t: 1, stl: 0, pp: 14, mvp: true  },
      { md: 2, team: 'red',   vs: 'green', result: 'L', score: '10–13', teamPts: 10, oppPts: 13, g: 6, a: 3, b: 1, d: 2, t: 2, stl: 1, pp: 16, mvp: false },
      { md: 3, team: 'green', vs: 'red',   result: 'W', score: '13–11', teamPts: 13, oppPts: 11, g: 10,a: 4, b: 1, d: 2, t: 0, stl: 0, pp: 18, mvp: true  },
      { md: 4, team: 'green', vs: 'red',   result: 'W', score: '13–8',  teamPts: 13, oppPts: 8,  g: 5, a: 3, b: 1, d: 2, t: 1, stl: 0, pp: 14, mvp: false },
    ],
  },
};
