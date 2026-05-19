export const VI_WEEKDAYS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'] as const;
export type ViWeekday = (typeof VI_WEEKDAYS)[number];

const DDMMYYYY_RE = /^(\d{2})\/(\d{2})\/(\d{4})$/;

export function isDDMMYYYY(s: string): boolean {
  return DDMMYYYY_RE.test(s);
}

export function parseDDMMYYYY(s: string): Date {
  const match = DDMMYYYY_RE.exec(s);
  if (!match) throw new Error(`invalid DD/MM/YYYY: ${s}`);
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new Error(`invalid calendar date: ${s}`);
  }
  return date;
}

export function formatMatchdayDate(s: string): string {
  const d = parseDDMMYYYY(s);
  return `${VI_WEEKDAYS[d.getUTCDay()]}, ${s}`;
}

export function formatMatchdayDateShort(s: string): string {
  const d = parseDDMMYYYY(s);
  const [dd, mm] = s.split('/');
  return `${VI_WEEKDAYS[d.getUTCDay()]}, ${dd}/${mm}`;
}

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isoToDDMMYYYY(s: string | null | undefined): string | null {
  if (!s) return null;
  const m = ISO_DATE_RE.exec(s);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : s;
}
