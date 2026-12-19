import { describe, expect, it } from 'vitest';

import { degradedRecord, savedColombo, savedPages } from '@/test/fixtures/history/fixtures';

import { buildExplorerHref } from './explorer-link';
import { formatLocationLabel, formatRecordRange, statsPreview, unitSymbol } from './format-record';
import {
  buildListParams,
  countActiveFilters,
  defaultListParams,
  normalizeQuery,
  parseListParams,
  toApiQuery,
} from './list-params';
import { clampPage, getPageItems, getRangeLabel } from './pagination';
import { toHistoricalResult } from './record-adapter';
import { getRecordPatch, isEmptyPatch, requiresRefetch } from './record-diff';

describe('saved history list helpers', () => {
  it('round-trips valid parameters and omits defaults', () => {
    expect(buildListParams(defaultListParams).toString()).toBe('');
    const input = {
      ...defaultListParams,
      page: 3,
      pageSize: 20,
      q: 'under_%',
      unit: 'celsius' as const,
      dateFrom: '2026-12-01',
      dateTo: '2026-12-10',
    };
    expect(parseListParams(buildListParams(input))).toEqual(input);
    expect(countActiveFilters(input)).toBe(4);
    expect(toApiQuery(input).get('q')).toBe('under_%');
    expect(toApiQuery(defaultListParams).get('page')).toBe('1');
  });
  it('ignores invalid filters and clamps numeric values to the API limits', () => {
    const parsed = parseListParams(
      new URLSearchParams(
        'page=-2&pageSize=999&sortBy=toString&order=bad&dateFrom=2026-02-30&unit=K',
      ),
    );
    expect(parsed).toEqual({ ...defaultListParams, pageSize: 50 });
    expect(parseListParams(new URLSearchParams('dateFrom=2026-12-12&dateTo=2026-12-01'))).toEqual(
      defaultListParams,
    );
    expect(normalizeQuery('  75%\tunder_cloud   ')).toBe('75% under_cloud');
    expect(normalizeQuery('x'.repeat(200))).toHaveLength(100);
  });
  it('limits page items and formats partial ranges', () => {
    expect(getPageItems(1, 1)).toEqual([1]);
    expect(getPageItems(3, 5)).toEqual([1, 2, 3, 4, 5]);
    expect(getPageItems(5, 20)).toEqual([1, '…', 4, 5, 6, '…', 20]);
    expect(getPageItems(19, 20)).toEqual([1, '…', 16, 17, 18, 19, 20]);
    expect(getRangeLabel(2, 10, 47)).toBe('Showing 11–20 of 47');
    expect(getRangeLabel(3, 10, 25)).toBe('Showing 21–25 of 25');
    expect(getRangeLabel(1, 10, 0)).toBe('Showing 0 records');
    expect(clampPage(99, 3)).toBe(3);
    expect(clampPage(99, 0)).toBe(1);
  });
});

describe('saved record helpers', () => {
  it('formats date ranges, place labels and stored units', () => {
    expect(formatRecordRange('2026-12-01', '2026-12-10')).toBe('1 – 10 Dec 2026');
    expect(formatRecordRange('2026-11-30', '2026-12-10')).toBe('30 Nov – 10 Dec 2026');
    expect(formatRecordRange('2025-12-31', '2026-01-01')).toBe('31 Dec 2025 – 1 Jan 2026');
    expect(formatRecordRange('2026-12-01', '2026-12-01')).toBe('1 Dec 2026');
    expect(formatLocationLabel({ ...savedColombo.location, admin1: 'COLOMBO' })).toBe(
      'Colombo, Sri Lanka',
    );
    expect(statsPreview(degradedRecord)).toEqual({ avg: '—', min: '—', max: '—', rain: '—' });
    const fahrenheit = savedPages
      .flatMap((page) => page.items)
      .find((item) => item.unit === 'fahrenheit');
    expect(fahrenheit && statsPreview(fahrenheit).avg).toMatch(/°F$/);
    expect(unitSymbol(savedColombo.unit)).toBe('°C');
  });
  it('adds only changed fields and separates name edits from weather fetches', () => {
    expect(isEmptyPatch(getRecordPatch(savedColombo, savedColombo))).toBe(true);
    expect(getRecordPatch(savedColombo, { ...savedColombo, notes: '   ' })).toEqual({
      notes: null,
    });
    expect(getRecordPatch(savedColombo, { ...savedColombo, notes: ' next ' })).toEqual({
      notes: 'next',
    });
    const rename = getRecordPatch(savedColombo, {
      ...savedColombo,
      location: { ...savedColombo.location, name: 'Colombo old town', latitude: 6.92713 },
    });
    expect(rename.location).toEqual({
      name: 'Colombo old town',
      admin1: 'Western Province',
      country: 'Sri Lanka',
      latitude: 6.9271,
      longitude: 79.8612,
    });
    expect(requiresRefetch(rename, savedColombo)).toBe(false);
    expect(requiresRefetch({ notes: 'A note' }, savedColombo)).toBe(false);
    expect(requiresRefetch({ unit: 'fahrenheit' }, savedColombo)).toBe(true);
    expect(requiresRefetch({ startDate: '2026-12-02' }, savedColombo)).toBe(true);
    expect(requiresRefetch({ endDate: '2026-12-09' }, savedColombo)).toBe(true);
    expect(
      requiresRefetch({ location: { ...savedColombo.location, latitude: 6.92719 } }, savedColombo),
    ).toBe(true);
  });
  it('adapts real readings and flags degraded data for the detail page', () => {
    const saved = toHistoricalResult(savedColombo);
    expect(saved.result).toMatchObject({
      units: savedColombo.units,
      stats: savedColombo.stats,
      daily: savedColombo.daily,
      location: { utcOffsetSeconds: 19800, elevation: null },
      meta: { cached: false, stale: false, fetchedAt: savedColombo.fetchedAt },
    });
    expect(toHistoricalResult(degradedRecord)).toEqual({ degraded: true, result: null });
    const link = new URL(buildExplorerHref(savedColombo), 'http://localhost');
    expect(link.pathname).toBe('/history');
    expect(link.searchParams.get('tz')).toBe('Asia/Colombo');
    expect(link.searchParams.get('start')).toBe('2026-12-01');
    expect(link.searchParams.get('unit')).toBeNull();
  });
});
