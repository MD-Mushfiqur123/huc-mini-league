import { describe, it, expect } from 'vitest';
import { inferLegacyDate } from '../../scripts/migrate-date-format';

describe('inferLegacyDate', () => {
  it('returns DD/MM/YYYY input unchanged', () => {
    expect(inferLegacyDate('22/11/2026', 2026)).toBe('22/11/2026');
  });

  it('parses "T7, 22/11" using season start year for months >= 10', () => {
    expect(inferLegacyDate('T7, 22/11', 2026)).toBe('22/11/2026');
    expect(inferLegacyDate('CN, 05/12', 2026)).toBe('05/12/2026');
    expect(inferLegacyDate('T6, 31/10', 2025)).toBe('31/10/2025');
  });

  it('parses "T2, 04/01" using season start year + 1 for months <= 6', () => {
    expect(inferLegacyDate('CN, 04/01', 2025)).toBe('04/01/2026');
    expect(inferLegacyDate('T7, 14/02', 2026)).toBe('14/02/2027');
    expect(inferLegacyDate('T3, 30/06', 2025)).toBe('30/06/2026');
  });

  it('parses "22/11" with no weekday prefix', () => {
    expect(inferLegacyDate('22/11', 2026)).toBe('22/11/2026');
  });

  it('zero-pads single-digit day/month', () => {
    expect(inferLegacyDate('T7, 4/11', 2026)).toBe('04/11/2026');
    expect(inferLegacyDate('T7, 04/1', 2025)).toBe('04/01/2026');
  });

  it('throws for ambiguous months 7-9', () => {
    expect(() => inferLegacyDate('T6, 15/08', 2026)).toThrow(/ambiguous/);
    expect(() => inferLegacyDate('CN, 01/07', 2025)).toThrow(/ambiguous/);
  });

  it('throws for unparseable input', () => {
    expect(() => inferLegacyDate('next saturday', 2026)).toThrow();
    expect(() => inferLegacyDate('', 2026)).toThrow();
  });
});
