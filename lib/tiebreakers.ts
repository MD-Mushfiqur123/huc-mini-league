export type TiebreakerRow = {
  primary: number;
  female: boolean;
  w: number;
  pp: number;
  gab: number;        // g + a + b precomputed by caller
  taDrop: number;     // ta + drop precomputed by caller
  name: string;
};

export type TiebreakerStatKey = 'w' | 'pp' | 'gab';

export const TIEBREAKER_REST: readonly TiebreakerStatKey[] = ['w', 'pp', 'gab'];

const nameCollator = new Intl.Collator('vi', { sensitivity: 'variant' });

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
  if (a.taDrop !== b.taDrop) return a.taDrop - b.taDrop;
  return nameCollator.compare(a.name, b.name);
}
