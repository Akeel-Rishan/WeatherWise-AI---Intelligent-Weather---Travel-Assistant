import { afterEach, expect, it, vi } from 'vitest';

import { defaultListParams } from '@/lib/history/list-params';

import { downloadExport, exportExplorerUrl, exportListUrl, exportRecordUrl } from './export';

afterEach(() => vi.unstubAllGlobals());

it('passes displayed units and rounded coordinates, and excludes list pagination', () => {
  const explorer = exportExplorerUrl({
    location: {
      name: '  Pointe-à-Pitre ',
      admin1: ' ',
      country: ' Guadeloupe ',
      latitude: 16.238556,
      longitude: -61.534971,
    },
    startDate: '2026-12-01',
    endDate: '2026-12-10',
    unit: 'fahrenheit',
    format: 'csv',
    layout: 'report',
  });
  expect(Object.fromEntries(new URL(explorer, 'http://localhost').searchParams)).toEqual({
    lat: '16.2386',
    lon: '-61.535',
    name: 'Pointe-à-Pitre',
    country: 'Guadeloupe',
    startDate: '2026-12-01',
    endDate: '2026-12-10',
    unit: 'fahrenheit',
    format: 'csv',
    layout: 'report',
  });
  expect(
    exportListUrl(
      {
        ...defaultListParams,
        page: 3,
        pageSize: 20,
        q: '%_test',
        unit: 'fahrenheit',
        dateFrom: '2026-12-01',
        sortBy: 'locationName',
        order: 'asc',
      },
      { format: 'json' },
    ),
  ).toBe(
    '/api/history/export?q=%25_test&unit=fahrenheit&dateFrom=2026-12-01&sortBy=locationName&order=asc&format=json',
  );
  expect(exportRecordUrl('id', { format: 'json', layout: 'report' })).toBe(
    '/api/history/id/export?format=json',
  );
});

it('uses the exposed filename and falls back if the header is absent', async () => {
  const mock = vi
    .fn()
    .mockResolvedValueOnce(
      new Response('a,b', {
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': "attachment; filename*=UTF-8''caf%C3%A9.csv",
        },
      }),
    )
    .mockResolvedValueOnce(new Response('{}', { headers: { 'Content-Type': 'application/json' } }));
  vi.stubGlobal('fetch', mock);
  await expect(downloadExport('/api/history/export?format=csv')).resolves.toMatchObject({
    filename: 'café.csv',
    size: 3,
  });
  await expect(downloadExport('/api/history/export?format=json')).resolves.toMatchObject({
    filename: 'weatherwise-export.json',
    size: 2,
  });
});

it.each([
  [400, 'VALIDATION_ERROR'],
  [404, 'NOT_FOUND'],
  [409, 'CONFLICT'],
  [429, 'RATE_LIMITED'],
  [502, 'UPSTREAM_ERROR'],
  [504, 'UPSTREAM_TIMEOUT'],
])('parses HTTP %i as a JSON error even for CSV', async (status, code) => {
  const failed = Response.json(
    { success: false, error: { code, message: 'Export rejected', details: { sample: 1 } } },
    {
      status,
      headers: { 'X-Request-Id': 'request-id', 'Retry-After': '8' },
    },
  );
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(failed));
  await expect(downloadExport('/api/history/export?format=csv')).rejects.toMatchObject({
    status,
    code,
    message: 'Export rejected',
    requestId: 'request-id',
    details: { sample: 1 },
    retryAfterSeconds: 8,
  });
});

it('rejects proxy HTML and handles network failures without creating a download', async () => {
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValueOnce(
        new Response('<!doctype html>', { headers: { 'Content-Type': 'text/html' } }),
      )
      .mockRejectedValueOnce(new TypeError('Failed to fetch')),
  );
  await expect(downloadExport('/api/history/export?format=csv')).rejects.toMatchObject({
    code: 'INVALID_RESPONSE',
  });
  await expect(downloadExport('/api/history/export?format=csv')).rejects.toMatchObject({
    code: 'NETWORK_ERROR',
  });
});
