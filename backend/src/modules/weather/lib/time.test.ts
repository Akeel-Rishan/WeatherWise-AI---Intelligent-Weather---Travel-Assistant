import { expect, it } from 'vitest';

import { addDays, floorToHour, getWeekdayShort, localToUtcIso, parseLocalIso } from './time.js';

it('parses calendar parts, floors the hour, and rejects impossible dates', () => {
  expect(parseLocalIso('2026-12-19T01:45')).toEqual({
    year: 2026,
    month: 12,
    day: 19,
    hour: 1,
    minute: 45,
  });
  expect(floorToHour('2026-12-19T01:45')).toBe('2026-12-19T01:00');
  expect(() => parseLocalIso('2026-02-30T12:00')).toThrow(RangeError);
  expect(() => parseLocalIso('2026-12-19T24:00')).toThrow(RangeError);
});

it.each([
  ['2026-12-19T01:45', 19_800, '2026-12-18T20:15:00.000Z'],
  ['2026-12-18T23:45', -28_800, '2026-12-19T07:45:00.000Z'],
  ['2026-12-19T09:15', 46_800, '2026-12-18T20:15:00.000Z'],
  ['2026-12-19T02:00', 20_700, '2026-12-18T20:15:00.000Z'],
])('converts %s at offset %s seconds to UTC', (local, offset, utc) => {
  expect(localToUtcIso(local, offset)).toBe(utc);
});

it.each([
  ['2026-12-19', 'Sat'],
  ['2026-12-18', 'Fri'],
  ['2024-02-29', 'Thu'],
  ['2027-01-01', 'Fri'],
])('computes the weekday for %s without a server timezone', (date, day) => {
  expect(getWeekdayShort(date)).toBe(day);
});

it.each([
  ['2026-12-31', 1, '2027-01-01'],
  ['2024-02-28', 1, '2024-02-29'],
  ['2026-03-01', -1, '2026-02-28'],
])('adds UTC calendar days across boundaries', (date, days, result) => {
  expect(addDays(date, days)).toBe(result);
});
