const DDMMYYYY_RE = /^\d{2}\/\d{2}\/\d{4}$/;
const WEEKDAY_PREFIX_RE = /^(CN|T[2-7]),\s*/;
const DDMM_RE = /^(\d{1,2})\/(\d{1,2})$/;

export function inferLegacyDate(raw: string, seasonStartYear: number): string {
  if (DDMMYYYY_RE.test(raw)) return raw;

  const stripped = raw.replace(WEEKDAY_PREFIX_RE, '').trim();
  const match = DDMM_RE.exec(stripped);
  if (!match) throw new Error(`unparseable matchday.date: "${raw}"`);

  const day = Number(match[1]);
  const month = Number(match[2]);
  if (!(day >= 1 && day <= 31 && month >= 1 && month <= 12)) {
    throw new Error(`invalid day/month in "${raw}"`);
  }

  let year: number;
  if (month >= 10) {
    year = seasonStartYear;
  } else if (month <= 6) {
    year = seasonStartYear + 1;
  } else {
    throw new Error(`ambiguous year for month ${month} in "${raw}" (months 7-9 not inferrable)`);
  }

  const dd = String(day).padStart(2, '0');
  const mm = String(month).padStart(2, '0');
  return `${dd}/${mm}/${year}`;
}
