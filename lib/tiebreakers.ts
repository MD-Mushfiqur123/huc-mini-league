export type TiebreakerRow = {
  primary: number;
  female: boolean;
  w: number;
  pp: number;
  g: number;
  a: number;
  b: number;
};

export type TiebreakerStatKey = 'w' | 'pp' | 'g' | 'a' | 'b';

export const TIEBREAKER_REST: readonly TiebreakerStatKey[] = ['w', 'pp', 'g', 'a', 'b'];

export function compareTiebreaker(
  a: TiebreakerRow,
  b: TiebreakerRow,
  skipKeys: readonly TiebreakerStatKey[] = [],
): number {
  if (b.primary !== a.primary) return b.primary - a.primary;
  if (a.female !== b.female) return a.female ? -1 : 1;
  for (const k of TIEBREAKER_REST) {
    if (skipKeys.includes(k)) continue;
    if (b[k] !== a[k]) return b[k] - a[k];
  }
  return 0;
}
