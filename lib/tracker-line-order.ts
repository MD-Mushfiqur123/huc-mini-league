type NamedPlayer = { player_id: string; name: string };

const collator = new Intl.Collator('vi', { sensitivity: 'base' });

export function sortByName(pids: string[], roster: readonly NamedPlayer[]): string[] {
  const nameOf = (pid: string) =>
    roster.find(r => r.player_id === pid)?.name ?? pid;
  return [...pids].sort((a, b) => collator.compare(nameOf(a), nameOf(b)));
}

export function swapAtSlot(line: readonly string[], outgoing: string, incoming: string): string[] {
  const idx = line.indexOf(outgoing);
  if (idx === -1) return [...line];
  const next = [...line];
  next[idx] = incoming;
  return next;
}
