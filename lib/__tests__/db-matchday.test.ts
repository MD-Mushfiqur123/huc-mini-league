import { describe, it, expect } from 'vitest';
import { assertDateFormat, assertTimeFormat } from '../db';

describe('assertDateFormat', () => {
  it('accepts DD/MM/YYYY', () => {
    expect(() => assertDateFormat('22/11/2026')).not.toThrow();
    expect(() => assertDateFormat('01/01/2025')).not.toThrow();
  });
  it('rejects legacy "T7, 22/11" form', () => {
    expect(() => assertDateFormat('T7, 22/11')).toThrow(/DD\/MM\/YYYY/);
  });
  it('rejects ISO YYYY-MM-DD form', () => {
    expect(() => assertDateFormat('2026-11-22')).toThrow(/DD\/MM\/YYYY/);
  });
  it('rejects 2-digit year', () => {
    expect(() => assertDateFormat('22/11/26')).toThrow(/DD\/MM\/YYYY/);
  });
  it('rejects empty', () => {
    expect(() => assertDateFormat('')).toThrow(/DD\/MM\/YYYY/);
  });
});

describe('assertTimeFormat', () => {
  it('accepts HH:MM', () => {
    expect(() => assertTimeFormat('17:00')).not.toThrow();
    expect(() => assertTimeFormat('09:30')).not.toThrow();
  });
  it('rejects "5pm"', () => {
    expect(() => assertTimeFormat('5pm')).toThrow(/HH:MM/);
  });
  it('rejects "17:0"', () => {
    expect(() => assertTimeFormat('17:0')).toThrow(/HH:MM/);
  });
  it('rejects empty', () => {
    expect(() => assertTimeFormat('')).toThrow(/HH:MM/);
  });
});
