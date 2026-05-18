import { describe, it, expect } from 'vitest';
import {
  parseDDMMYYYY,
  formatMatchdayDate,
  formatMatchdayDateShort,
  VI_WEEKDAYS,
  isDDMMYYYY,
} from '../date';

describe('isDDMMYYYY', () => {
  it('accepts DD/MM/YYYY', () => {
    expect(isDDMMYYYY('22/11/2026')).toBe(true);
    expect(isDDMMYYYY('01/01/2025')).toBe(true);
  });
  it('rejects other shapes', () => {
    expect(isDDMMYYYY('22/11')).toBe(false);
    expect(isDDMMYYYY('2026-11-22')).toBe(false);
    expect(isDDMMYYYY('T7, 22/11')).toBe(false);
    expect(isDDMMYYYY('22/11/26')).toBe(false);
    expect(isDDMMYYYY('')).toBe(false);
  });
});

describe('parseDDMMYYYY', () => {
  it('parses DD/MM/YYYY into a UTC Date', () => {
    const d = parseDDMMYYYY('22/11/2026');
    expect(d.getUTCFullYear()).toBe(2026);
    expect(d.getUTCMonth()).toBe(10);
    expect(d.getUTCDate()).toBe(22);
  });
  it('throws on malformed input', () => {
    expect(() => parseDDMMYYYY('22/11')).toThrow();
    expect(() => parseDDMMYYYY('99/99/2026')).toThrow();
  });
});

describe('formatMatchdayDate', () => {
  it('renders with Vietnamese weekday prefix and full year', () => {
    expect(formatMatchdayDate('22/11/2026')).toBe('CN, 22/11/2026');
    expect(formatMatchdayDate('21/11/2026')).toBe('T7, 21/11/2026');
  });
});

describe('formatMatchdayDateShort', () => {
  it('omits the year', () => {
    expect(formatMatchdayDateShort('22/11/2026')).toBe('CN, 22/11');
    expect(formatMatchdayDateShort('21/11/2026')).toBe('T7, 21/11');
  });
});

describe('VI_WEEKDAYS', () => {
  it('is indexed Sunday=0..Saturday=6', () => {
    expect(VI_WEEKDAYS[0]).toBe('CN');
    expect(VI_WEEKDAYS[1]).toBe('T2');
    expect(VI_WEEKDAYS[6]).toBe('T7');
  });
});
