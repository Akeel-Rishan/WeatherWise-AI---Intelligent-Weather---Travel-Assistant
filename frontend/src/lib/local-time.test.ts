import { afterEach, expect, it, vi } from 'vitest';

import {
  formatLocalDateLong,
  formatLocalTime,
  formatUtcOffset,
  getNowInTimezone,
  localIsoToMinutesOfDay,
  parseLocalIso,
} from './local-time';

afterEach(() => vi.useRealTimers());

it('parses without a host timezone and rejects invalid wall times', () => {
  expect(parseLocalIso('2026-12-19T14:30')).toEqual({
    year: 2026,
    month: 12,
    day: 19,
    hour: 14,
    minute: 30,
  });
  expect(localIsoToMinutesOfDay('2026-12-19T14:30')).toBe(870);
  for (const value of [
    '2026-02-29T12:00',
    '2024-02-30T12:00',
    '2026-12-19T24:00',
    '2026-12-19T12:34Z',
  ]) {
    expect(parseLocalIso(value)).toBeNull();
  }
  expect(formatLocalTime('2026-12-19T00:05')).toBe('12:05 AM');
  expect(formatLocalTime('2026-12-19T12:00')).toBe('12:00 PM');
  expect(formatLocalTime('2026-12-19T14:30', { hour12: false })).toBe('14:30');
});

it.each([
  ['2024-02-29T11:00', 'Thursday, 29 February'],
  ['2024-03-01T00:00', 'Friday, 1 March'],
  ['2025-12-31T23:59', 'Wednesday, 31 December'],
  ['2026-01-01T00:00', 'Thursday, 1 January'],
  ['2026-12-19T12:30', 'Saturday, 19 December'],
])('formats deterministic local date %s', (local, display) => {
  expect(formatLocalDateLong(local)).toBe(display);
});

it('reads different sides of the date line and formats midnight for an IANA zone', () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-19T07:45:00Z'));
  expect(getNowInTimezone('Asia/Colombo').dateIso).toBe('2026-12-19T13:15');
  expect(getNowInTimezone('America/Los_Angeles').dateIso).toBe('2026-12-18T23:45');
  expect(getNowInTimezone('Pacific/Auckland').dateIso).toBe('2026-12-19T20:45');
  expect(getNowInTimezone('Pacific/Auckland', new Date('2026-12-19T11:05:00Z')).dateIso).toBe(
    '2026-12-20T00:05',
  );
});

it.each([
  [19800, 'UTC+5:30'],
  [-28800, 'UTC-8'],
  [46800, 'UTC+13'],
  [20700, 'UTC+5:45'],
  [0, 'UTC'],
])('formats UTC offset %s', (seconds, display) => {
  expect(formatUtcOffset(seconds)).toBe(display);
});
