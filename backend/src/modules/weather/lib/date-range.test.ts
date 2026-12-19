import { expect, it } from 'vitest';

import { splitDateRange, validateCompletedDays, validateDateRange } from './date-range.js';
import { compareDates, daysBetweenInclusive, formatDateLong, isValidDateString } from './time.js';

const limits = { minDate: '1940-01-01', maxDays: 366, utcToday: '2026-12-19' };

it.each([
  '2026-02-30',
  '2026-13-01',
  'tomorrow',
  '12/01/2026',
  ' 2026-12-01',
  '2026-12-01\n',
  '2026-12-01T00:00',
])('rejects invalid date %j', (startDate) => {
  expect(isValidDateString(startDate)).toBe(false);
  expect(validateDateRange({ startDate, endDate: '2026-12-01' }, limits)).toEqual([
    { path: 'startDate', message: 'Use a valid YYYY-MM-DD date' },
  ]);
});

it.each([
  ['2026-12-02', '2026-12-01', 'startDate', 'Start date must be on or before end date'],
  ['1939-12-31', '1940-01-01', 'startDate', 'Start date cannot be earlier than 1940-01-01'],
  ['2024-01-01', '2025-01-01', 'endDate', 'Date range cannot exceed 366 days (requested 367)'],
  ['2026-12-17', '2026-12-21', 'endDate', 'End date cannot be in the future'],
])('rejects range %s to %s with a field-specific message', (startDate, endDate, path, message) => {
  expect(validateDateRange({ startDate, endDate }, limits)).toEqual([{ path, message }]);
});

it('accepts 366 days, a single day, leap dates and UTC tomorrow for local evaluation', () => {
  expect(validateDateRange({ startDate: '2024-01-01', endDate: '2024-12-31' }, limits)).toEqual([]);
  expect(validateDateRange({ startDate: '2024-02-29', endDate: '2024-02-29' }, limits)).toEqual([]);
  expect(validateDateRange({ startDate: '2026-12-19', endDate: '2026-12-20' }, limits)).toEqual([]);
  expect(daysBetweenInclusive('2024-02-28', '2024-03-01')).toBe(3);
  expect(daysBetweenInclusive('2023-02-28', '2023-03-01')).toBe(2);
  expect(compareDates('2024-02-29', '2024-03-01')).toBe(-1);
  expect(formatDateLong('2026-12-01')).toBe('1 Dec 2026');
});

it('splits only after the archive cutoff and allows the location’s yesterday', () => {
  const cutoff = '2026-12-12';
  const old = { startDate: '2026-12-01', endDate: cutoff };
  const recent = { startDate: '2026-12-13', endDate: '2026-12-18' };
  expect(splitDateRange(old, cutoff)).toEqual({ archive: old, recent: null });
  expect(splitDateRange(recent, cutoff)).toEqual({ archive: null, recent });
  expect(splitDateRange({ startDate: old.startDate, endDate: recent.endDate }, cutoff)).toEqual({
    archive: old,
    recent,
  });
  expect(validateCompletedDays('2026-12-18', '2026-12-19')).toBeUndefined();
  expect(validateCompletedDays('2026-12-19', '2026-12-19')?.message).toContain(
    'on or before 2026-12-18',
  );
});
