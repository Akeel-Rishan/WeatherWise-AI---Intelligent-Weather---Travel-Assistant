import { describe, expect, it } from 'vitest';

import {
  explorerColombo,
  fortyDays,
  historicalColombo,
  missingHistory,
} from '@/test/fixtures/historical/fixtures';

import { buildHistoricalChartRows, getXAxisTicks, summarizeHistorical } from './chart-rows';
import { daysBetweenInclusive, isValidDateString, validateRange } from './date-range';
import { getMaxEndDate } from './limits';
import { getPresets } from './presets';
import { getQuerySignature } from './save-signature';
import { buildExplorerParams, parseExplorerParams } from './search-params';
import { paginate, sortDailyRows } from './table';

describe('date ranges', () => {
  it('checks leap dates, inclusive ranges and exact API messages', () => {
    expect(isValidDateString('2024-02-29')).toBe(true);
    expect(isValidDateString('2026-02-29')).toBe(false);
    expect(daysBetweenInclusive('2024-02-28', '2024-03-01')).toBe(3);
    expect(
      validateRange({ startDate: '2024-01-01', endDate: '2024-12-31', maxEndDate: '2026-12-18' }),
    ).toEqual([]);
    for (const [startDate, endDate, message] of [
      ['2024-01-01', '2025-01-01', 'Date range cannot exceed 366 days (requested 367)'],
      ['1939-12-31', '1940-01-02', 'Start date cannot be earlier than 1940-01-01'],
      ['2026-12-10', '2026-12-09', 'Start date must be on or before end date'],
      ['2026-12-18', '2026-12-19', 'End date must be on or before 2026-12-18'],
    ])
      expect(validateRange({ startDate, endDate, maxEndDate: '2026-12-18' })[0].message).toBe(
        message,
      );
  });

  it('uses the local day and flags the UTC fallback', () => {
    const now = new Date('2026-12-19T01:00:00Z');
    expect(getMaxEndDate({ timezone: 'Asia/Colombo' }, now)).toEqual({
      maxEndDate: '2026-12-18',
      approximate: false,
    });
    expect(getMaxEndDate({ timezone: 'Pacific/Auckland' }, now).maxEndDate).toBe('2026-12-18');
    expect(getMaxEndDate({ timezone: 'America/Los_Angeles' }, now).maxEndDate).toBe('2026-12-17');
    expect(getMaxEndDate({ timezone: null }, now)).toEqual({
      maxEndDate: '2026-12-18',
      approximate: true,
    });
  });

  it('provides trailing ranges and a full previous calendar month', () => {
    const presets = getPresets('2024-03-18');
    expect(presets.find(({ id }) => id === 'previous-month')).toMatchObject({
      startDate: '2024-02-01',
      endDate: '2024-02-29',
    });
    expect(getPresets('2026-01-03')[3]).toMatchObject({
      startDate: '2025-12-01',
      endDate: '2025-12-31',
    });
    expect(
      presets
        .filter(({ id }) => id !== 'previous-month')
        .map(({ startDate, endDate }) => daysBetweenInclusive(startDate, endDate)),
    ).toEqual([7, 30, 90, 365]);
    expect(getPresets('1940-01-02').every(({ startDate }) => startDate === '1940-01-01')).toBe(
      true,
    );
  });
});

it('round-trips valid links, rounds coordinates and drops invalid or partial inputs', () => {
  const link = buildExplorerParams({
    ...explorerColombo,
    location: { ...explorerColombo.location, latitude: 6.927141 },
  });
  expect(link.get('lat')).toBe('6.9271');
  expect(link.has('unit')).toBe(false);
  expect(parseExplorerParams(link)).toMatchObject({
    startDate: '2026-12-01',
    location: { name: 'Colombo', latitude: 6.9271 },
  });
  for (const [key, value] of [
    ['lat', '999'],
    ['lon', '0xFF'],
    ['start', '2026-02-30'],
    ['name', 'x'.repeat(121)],
    ['tz', 'Fake/Zone'],
  ]) {
    const bad = new URLSearchParams(link);
    bad.set(key, value);
    expect(parseExplorerParams(bad)).toBeNull();
  }
  expect(parseExplorerParams(new URLSearchParams('lat=1&lon=2'))).toBeNull();
});

it('preserves null chart gaps, spaces large ranges and paginates in both directions', () => {
  const [row] = buildHistoricalChartRows(missingHistory.daily);
  expect(row).toMatchObject({
    date: '2026-12-01',
    band: null,
    tempMean: null,
    precipitationSum: null,
  });
  const rows = buildHistoricalChartRows(fortyDays.daily);
  expect(getXAxisTicks(rows, 500).length).toBeLessThanOrEqual(8);
  expect(getXAxisTicks(rows, 320)[0]).toBe(rows[0].date);
  const descending = sortDailyRows(fortyDays.daily, 'desc');
  expect(descending[0].date).toBe(fortyDays.range.endDate);
  expect(paginate(descending, 2, 15)).toMatchObject({ first: 16, last: 30, totalPages: 3 });
  expect(paginate(descending, 99, 15)).toMatchObject({ first: 31, last: 40, page: 3 });
  expect(summarizeHistorical(historicalColombo).rain).toContain('46.9 mm');
  expect(
    summarizeHistorical({ ...historicalColombo, daily: missingHistory.daily }).rain,
  ).not.toMatch(/No measurable rain/);
});

it('keys saved state by rounded coordinates, dates and unit', () => {
  const area = { lat4: 6.927141, lon4: 79.861211, startDate: '2026-12-01', endDate: '2026-12-10' };
  expect(getQuerySignature({ ...area, unit: 'celsius' })).toBe(
    '6.9271:79.8612:2026-12-01:2026-12-10:celsius',
  );
  expect(getQuerySignature({ ...area, unit: 'fahrenheit' })).not.toBe(
    getQuerySignature({ ...area, unit: 'celsius' }),
  );
});
