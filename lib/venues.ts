export const VENUES = [
  'Sân Hồ Tây',
  'Sân Mỹ Đình',
  'Sân Bách Khoa',
] as const;

export type Venue = (typeof VENUES)[number];

export const DEFAULT_VENUE: Venue = VENUES[0];
