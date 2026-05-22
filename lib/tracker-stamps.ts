export type Tally = {
  g: number;
  a: number;
  b: number;
  ta: number;
  d: number;
  stl: number;
  c: number;
};

export type StatKey = keyof Tally;

export type StampEvent = { pid: string; key: StatKey };

export const emptyTally = (): Tally => ({
  g: 0, a: 0, b: 0, ta: 0, d: 0, stl: 0, c: 0,
});

export function applyTap(
  tallies: Record<string, Tally>,
  pid: string,
  key: StatKey,
  delta: number,
): Record<string, Tally> {
  const cur = tallies[pid] ?? emptyTally();
  const nextValue = (cur[key] ?? 0) + delta;
  if (nextValue <= 0 && Object.values({ ...cur, [key]: 0 }).every(v => v === 0)) {
    const rest = { ...tallies };
    delete rest[pid];
    return rest;
  }
  return { ...tallies, [pid]: { ...cur, [key]: Math.max(0, nextValue) } };
}

export function applyStamps(
  tallies: Record<string, Tally>,
  events: StampEvent[],
  delta: 1 | -1,
): Record<string, Tally> {
  return events.reduce((acc, e) => applyTap(acc, e.pid, e.key, delta), tallies);
}

export function buildPairedStamps(args: {
  scorer: string;
  assist: string | null;
  callahan: boolean;
  callahanThrower: string | null;
}): StampEvent[] {
  if (args.callahan && !args.callahanThrower) {
    throw new Error('buildPairedStamps: callahan=true requires callahanThrower');
  }
  const stamps: StampEvent[] = [{ pid: args.scorer, key: 'g' }];
  if (args.assist) stamps.push({ pid: args.assist, key: 'a' });
  if (args.callahan) {
    stamps.push({ pid: args.scorer, key: 'c' });
    stamps.push({ pid: args.callahanThrower!, key: 'ta' });
  }
  return stamps;
}
