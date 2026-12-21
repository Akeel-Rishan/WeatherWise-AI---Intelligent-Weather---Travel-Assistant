import { readFileSync } from 'node:fs';

import request from 'supertest';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { createApp } from '../../app.js';
import { env } from '../../config/env.js';
import { findRecord, readRecordExport } from '../history/history.repository.js';
import type { StoredRecord } from '../history/history.types.js';
import { historicalExample } from '../weather/historical.examples.js';
import { historicalCache } from '../weather/historical.service.js';
import { archiveSchema, fetchArchive } from '../weather/providers/open-meteo-archive.provider.js';

import { jsonListSchema, jsonReportSchema } from './export.schemas.js';

vi.mock('../history/history.repository.js', async (original) => ({
  ...(await original<typeof import('../history/history.repository.js')>()),
  findRecord: vi.fn(),
  readRecordExport: vi.fn(),
}));
vi.mock('../weather/providers/open-meteo-archive.provider.js', async (original) => ({
  ...(await original<typeof import('../weather/providers/open-meteo-archive.provider.js')>()),
  fetchArchive: vi.fn(),
}));

const id = 'f512bb89-1433-48fe-a87e-26142fdaf39e';
const record = {
  id,
  locationName: 'Colombo',
  admin1: 'Western Province',
  country: 'Sri Lanka',
  latitude: 6.9271,
  longitude: 79.8612,
  timezone: 'Asia/Colombo',
  unit: 'CELSIUS',
  startDate: new Date('2026-12-01T00:00:00Z'),
  endDate: new Date('2026-12-03T00:00:00Z'),
  notes: '=1+2',
  summary: historicalExample.summary,
  weatherData: historicalExample.daily,
  stats: historicalExample.stats,
  containsProvisionalData: false,
  dataSource: 'Open-Meteo',
  fetchedAt: new Date('2026-12-19T05:00:00Z'),
  createdAt: new Date('2026-12-19T05:00:00Z'),
  updatedAt: new Date('2026-12-19T05:00:00Z'),
} satisfies StoredRecord;
const historyPath = '/api/history/export';
const savedPath = `/api/history/${id}/export`;
const explorerPath = '/api/weather/historical/export';
const validQuery = { lat: 6.9271, lon: 79.8612, startDate: '2026-12-01', endDate: '2026-12-10' };
let app: ReturnType<typeof createApp>;

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-19T05:00:00Z'));
  app = createApp();
  await historicalCache.clear();
  vi.mocked(findRecord).mockReset().mockResolvedValue(record);
  vi.mocked(readRecordExport)
    .mockReset()
    .mockResolvedValue({ items: [record], totalItems: 1 });
  const fixture = readFileSync(
    new URL('../weather/fixtures/colombo-archive.json', import.meta.url),
    'utf8',
  );
  vi.mocked(fetchArchive)
    .mockReset()
    .mockResolvedValue(archiveSchema.parse(JSON.parse(fixture)));
});
afterEach(() => vi.useRealTimers());

it('serves saved CSV and JSON attachments with matching data and exposed headers', async () => {
  const csv = await request(app)
    .get(savedPath)
    .query({ format: 'csv', layout: 'report' })
    .set('Origin', env.CORS_ORIGIN)
    .expect(200)
    .expect('Content-Type', 'text/csv; charset=utf-8')
    .expect('Cache-Control', 'no-store')
    .expect('X-Content-Type-Options', 'nosniff');
  expect(csv.headers['access-control-expose-headers']).toContain('Content-Disposition');
  expect(csv.headers['content-disposition']).toMatch(/colombo_2026-12-01_2026-12-03_c_report\.csv/);
  expect(Number(csv.headers['content-length'])).toBe(Buffer.byteLength(csv.text));
  expect(csv.text).toContain("Notes,'=1+2\r\n");
  const json = await request(app)
    .get(savedPath)
    .query({ format: 'json', layout: 'report' })
    .expect(200);
  expect(json.headers['content-disposition']).toMatch(/_c\.json/);
  expect(jsonReportSchema.parse(json.body).daily).toEqual(historicalExample.daily);
  expect(fetchArchive).not.toHaveBeenCalled();
});

it('dispatches the literal list path before the id parser and forwards matching filters and sort', async () => {
  const query = {
    format: 'json',
    q: '%_',
    unit: 'celsius',
    dateFrom: '2026-12-03',
    dateTo: '2026-12-03',
    sortBy: 'locationName',
    order: 'asc',
  };
  const { body } = await request(app).get(historyPath).query(query).expect(200);
  expect(jsonListSchema.parse(body).count).toBe(1);
  expect(readRecordExport).toHaveBeenCalledExactlyOnceWith(
    {
      q: query.q,
      unit: query.unit,
      dateFrom: query.dateFrom,
      dateTo: query.dateTo,
      sortBy: query.sortBy,
      order: query.order,
    },
    env.MAX_EXPORT_RECORDS,
  );
  expect(findRecord).not.toHaveBeenCalled();
  expect(fetchArchive).not.toHaveBeenCalled();
});

it('returns standard JSON errors for malformed, missing, degraded and over-cap exports', async () => {
  await request(app)
    .get('/api/history/not-a-uuid/export?format=csv')
    .expect(400)
    .expect('Content-Type', /json/)
    .expect(({ body }) => expect(body.error.code).toBe('VALIDATION_ERROR'));
  await request(app).get(savedPath).query({ format: 'pdf' }).expect(400);
  vi.mocked(findRecord)
    .mockResolvedValueOnce(null)
    .mockResolvedValueOnce({ ...record, weatherData: {} });
  await request(app).get(savedPath).query({ format: 'csv' }).expect(404);
  await request(app)
    .get(savedPath)
    .query({ format: 'csv' })
    .expect(409)
    .expect(({ body, headers }) => {
      expect(body.error.message).toContain('Refresh the record before exporting.');
      expect(headers['content-disposition']).toBeUndefined();
    });
  vi.mocked(readRecordExport)
    .mockResolvedValueOnce({ items: [], totalItems: env.MAX_EXPORT_RECORDS + 1 })
    .mockResolvedValueOnce({ items: [], totalItems: 0 });
  await request(app)
    .get(historyPath)
    .query({ format: 'csv' })
    .expect(400)
    .expect(({ body }) =>
      expect(body.error.message).toBe(
        `Too many records to export (${env.MAX_EXPORT_RECORDS + 1}). Narrow your filters; the maximum is ${env.MAX_EXPORT_RECORDS}.`,
      ),
    );
  await request(app)
    .get(historyPath)
    .query({ format: 'csv' })
    .expect(404)
    .expect(({ body }) => expect(body.error.message).toBe('No records match these filters'));
});

it('shares the real historical cache and date validation across export and JSON view', async () => {
  await request(app)
    .get(explorerPath)
    .query({ ...validQuery, format: 'csv', name: '   ලංකාව  ' })
    .expect(200)
    .expect(({ text }) => expect(text).toContain('ලංකාව'));
  const result = await request(app)
    .get(explorerPath)
    .query({ ...validQuery, format: 'json' })
    .expect(200);
  const original = await request(app).get('/api/weather/historical').query(validQuery).expect(200);
  expect(jsonReportSchema.parse(result.body).daily).toEqual(original.body.data.daily);
  expect(result.body.location.name).toBe('6.9271, 79.8612');
  expect(fetchArchive).toHaveBeenCalledOnce();
  const bad = { ...validQuery, endDate: '2026-02-30' };
  const exported = await request(app)
    .get(explorerPath)
    .query({ ...bad, format: 'csv' })
    .expect(400);
  const viewed = await request(app).get('/api/weather/historical').query(bad).expect(400);
  expect(exported.body.error).toEqual(viewed.body.error);
});

it('uses one rate limit across all three routes and documents both formats', async () => {
  const limit = env.EXPORT_RATE_LIMIT_MAX;
  env.EXPORT_RATE_LIMIT_MAX = 2;
  try {
    const isolated = createApp();
    await request(isolated).get(savedPath).query({ format: 'csv' }).expect(200);
    await request(isolated).get(historyPath).query({ format: 'csv' }).expect(200);
    await request(isolated)
      .get(explorerPath)
      .query({ ...validQuery, format: 'csv' })
      .expect(429)
      .expect('Cache-Control', 'no-store')
      .expect(({ body }) => expect(body.error.code).toBe('RATE_LIMITED'));
  } finally {
    env.EXPORT_RATE_LIMIT_MAX = limit;
  }
  const docs = await request(app).get('/api/docs.json').expect(200);
  for (const path of [historyPath, '/api/history/{id}/export', explorerPath]) {
    expect(Object.keys(docs.body.paths[path].get.responses['200'].content)).toEqual([
      'text/csv',
      'application/json',
    ]);
  }
});
