import request from 'supertest';
import { beforeEach, expect, it, vi } from 'vitest';

import { createApp } from '../../app.js';
import { env } from '../../config/env.js';
import { successEnvelope } from '../../docs/openapi.js';
import { AppError } from '../../utils/AppError.js';
import { historicalExample } from '../weather/historical.examples.js';
import { recordDetail, recordSummary, recordsPage } from './history.schemas.js';
import * as service from './history.service.js';
import type { SavedRecordDetail } from './history.types.js';

vi.mock('./history.service.js', () => ({
  createRecord: vi.fn(),
  listRecords: vi.fn(),
  getRecord: vi.fn(),
  updateRecord: vi.fn(),
  deleteRecord: vi.fn(),
  refreshRecord: vi.fn(),
}));

const mock = vi.mocked(service);
const id = 'f512bb89-1433-48fe-a87e-26142fdaf39e';
const route = '/api/history';
const resource = route + '/' + id;
const post = {
  location: {
    name: 'Colombo',
    admin1: 'Western Province',
    country: 'Sri Lanka',
    latitude: 6.9271,
    longitude: 79.8612,
  },
  startDate: '2026-12-01',
  endDate: '2026-12-03',
  notes: 'PRD example',
};
const detail = {
  ...post,
  location: { ...post.location, timezone: 'Asia/Colombo' },
  id,
  days: 3,
  unit: 'celsius',
  containsProvisionalData: false,
  dataSource: 'Open-Meteo',
  integrity: 'ok',
  units: historicalExample.units,
  daily: historicalExample.daily,
  stats: historicalExample.stats,
  summary: historicalExample.summary,
  fetchedAt: historicalExample.meta.fetchedAt,
  createdAt: historicalExample.meta.fetchedAt,
  updatedAt: historicalExample.meta.fetchedAt,
} satisfies SavedRecordDetail;
const summary = recordSummary.parse(detail);
let app: ReturnType<typeof createApp>;

beforeEach(() => {
  vi.resetAllMocks();
  mock.createRecord.mockResolvedValue(detail);
  mock.getRecord.mockResolvedValue(detail);
  mock.updateRecord.mockResolvedValue(detail);
  mock.refreshRecord.mockResolvedValue(detail);
  mock.deleteRecord.mockResolvedValue({ id, deleted: true });
  mock.listRecords.mockResolvedValue({
    items: [summary],
    pagination: {
      page: 1,
      pageSize: 10,
      totalItems: 1,
      totalPages: 1,
      hasNext: false,
      hasPrev: false,
    },
  });
  app = createApp();
});

it('serves all six operations with the standard success envelope and private cache headers', async () => {
  const saved = await request(app)
    .post(route)
    .send(post)
    .expect(201)
    .expect('Location', resource)
    .expect('Cache-Control', 'no-store');
  expect(successEnvelope(recordDetail).parse(saved.body).data).toEqual(detail);
  expect(mock.createRecord).toHaveBeenCalledExactlyOnceWith({ ...post, unit: 'celsius' });
  const browsing = await request(app)
    .get(route)
    .query({ pageSize: '1', q: 'Colombo' })
    .expect(200)
    .expect('Cache-Control', 'no-store');
  expect(successEnvelope(recordsPage).parse(browsing.body).data.items[0]).toEqual(summary);
  expect(mock.listRecords).toHaveBeenCalledWith({
    page: 1,
    pageSize: 1,
    q: 'Colombo',
    sortBy: 'createdAt',
    order: 'desc',
  });
  const read = await request(app).get(resource).expect(200).expect('Cache-Control', 'no-store');
  expect(read.body.data).toEqual(detail);
  const updated = await request(app)
    .patch(resource)
    .send({ notes: null })
    .expect(200)
    .expect('Cache-Control', 'no-store');
  expect(updated.body.success).toBe(true);
  expect(mock.updateRecord).toHaveBeenCalledExactlyOnceWith(id, { notes: null });
  await request(app)
    .post(resource + '/refresh')
    .expect(200)
    .expect('Cache-Control', 'no-store');
  expect(mock.refreshRecord).toHaveBeenCalledExactlyOnceWith(id);
  expect(
    (await request(app).delete(resource).expect(200).expect('Cache-Control', 'no-store')).body,
  ).toEqual({ success: true, data: { id, deleted: true } });
});

it.each([
  [{ location: { ...post.location, latitude: 91 } }, 'location.latitude'],
  [{ startDate: '2026-02-30' }, 'startDate'],
  [{ unit: 'kelvin' }, 'unit'],
  [{ notes: 'a'.repeat(501) }, 'notes'],
  [{ weatherData: [] }, ''],
] as const)('rejects a bad body at %s', async (change, field) => {
  const response = await request(app)
    .post(route)
    .send({ ...post, ...change })
    .expect(400)
    .expect('Cache-Control', 'no-store');
  expect(response.body).toMatchObject({
    success: false,
    error: {
      code: 'VALIDATION_ERROR',
      details: expect.arrayContaining([expect.objectContaining({ path: field, source: 'body' })]),
    },
    requestId: response.headers['x-request-id'],
  });
  expect(mock.createRecord).not.toHaveBeenCalled();
});

it.each([
  [{ pageSize: '51' }, 'pageSize'],
  [{ sortBy: 'foo' }, 'sortBy'],
  [{ dateFrom: '2026-12-05', dateTo: '2026-12-04' }, 'dateFrom'],
] as const)('returns field-specific errors for invalid list queries', async (query, field) => {
  const response = await request(app)
    .get(route)
    .query(query)
    .expect(400)
    .expect('Cache-Control', 'no-store');
  expect(response.body.error.details).toMatchObject([{ path: field, source: 'query' }]);
  expect(mock.listRecords).not.toHaveBeenCalled();
});

it('reports malformed IDs and absent records, rejects empty patches, and includes cache headers before body validation', async () => {
  const bad = await request(app)
    .get(route + '/broken-id')
    .expect(400)
    .expect('Cache-Control', 'no-store');
  expect(bad.body.error.details).toMatchObject([{ path: 'id', source: 'params' }]);
  mock.getRecord.mockRejectedValueOnce(AppError.notFound('Saved record not found'));
  const missing = await request(app).get(resource).expect(404).expect('Cache-Control', 'no-store');
  expect(missing.body.error).toMatchObject({
    code: 'NOT_FOUND',
    message: 'Saved record not found',
  });
  const empty = await request(app)
    .patch(resource)
    .send({})
    .expect(400)
    .expect('Cache-Control', 'no-store');
  expect(empty.body.error.details).toMatchObject([{ message: 'No changes provided' }]);
  await request(app)
    .post(route)
    .set('Content-Type', 'application/json')
    .send('{oops')
    .expect(400)
    .expect('Cache-Control', 'no-store');
  await request(app)
    .options(route)
    .set('Origin', env.CORS_ORIGIN)
    .set('Access-Control-Request-Method', 'POST')
    .expect(204)
    .expect('Cache-Control', 'no-store');
});

it('serializes duplicate conflicts and upstream failures', async () => {
  mock.createRecord.mockRejectedValueOnce(
    new AppError('CONFLICT', 'This location, date range and unit are already saved', {
      existingId: id,
    }),
  );
  const conflict = await request(app)
    .post(route)
    .send(post)
    .expect(409)
    .expect('Cache-Control', 'no-store');
  expect(conflict.body.error).toMatchObject({ code: 'CONFLICT', details: { existingId: id } });
  mock.createRecord.mockRejectedValueOnce(AppError.upstream());
  await request(app).post(route).send(post).expect(502).expect('Cache-Control', 'no-store');
  mock.refreshRecord.mockRejectedValueOnce(new AppError('UPSTREAM_TIMEOUT', 'Timed out'));
  const timedOut = await request(app)
    .post(resource + '/refresh')
    .expect(504)
    .expect('Cache-Control', 'no-store');
  expect(timedOut.body.error.code).toBe('UPSTREAM_TIMEOUT');
});

it('keeps independent read and write rate limits and returns the standard 429 envelope', async () => {
  const before = [env.HISTORY_RATE_LIMIT_MAX, env.HISTORY_WRITE_RATE_LIMIT_MAX] as const;
  env.HISTORY_RATE_LIMIT_MAX = 2;
  env.HISTORY_WRITE_RATE_LIMIT_MAX = 1;
  try {
    const limited = createApp();
    await request(limited).post(route).send(post).expect(201);
    const rejectedWrite = await request(limited)
      .patch(resource)
      .send({ notes: 'Update' })
      .expect(429)
      .expect('Cache-Control', 'no-store')
      .expect('Retry-After', /\d+/);
    expect(rejectedWrite.body.error.code).toBe('RATE_LIMITED');
    await request(limited).get(route).expect(200);
    await request(limited).get(resource).expect(200);
    const rejectedRead = await request(limited)
      .get(route)
      .expect(429)
      .expect('Cache-Control', 'no-store');
    expect(rejectedRead.body.error.code).toBe('RATE_LIMITED');
  } finally {
    [env.HISTORY_RATE_LIMIT_MAX, env.HISTORY_WRITE_RATE_LIMIT_MAX] = before;
  }
});

it('registers all history operations and emits a trimmed valid Colombo example', async () => {
  const { body } = await request(app).get('/api/docs.json').expect(200);
  const operations = body.paths;
  expect(Object.keys(operations[route]).sort()).toEqual(['get', 'post']);
  expect(Object.keys(operations[route + '/{id}']).sort()).toEqual(['delete', 'get', 'patch']);
  expect(Object.keys(operations[route + '/{id}/refresh'])).toContain('post');
  const listed = operations[route].get.parameters.map(({ name }: { name: string }) => name);
  expect(listed).toEqual([
    'page',
    'pageSize',
    'q',
    'unit',
    'dateFrom',
    'dateTo',
    'sortBy',
    'order',
  ]);
  const create = operations[route].post;
  expect(Object.keys(create.responses)).toEqual(
    expect.arrayContaining(['201', '400', '409', '429', '502', '504']),
  );
  const { data } = successEnvelope(recordDetail).parse(
    create.responses['201'].content['application/json'].schema.example,
  );
  expect(data).toMatchObject({ startDate: '2026-12-01', endDate: '2026-12-10', days: 10 });
  expect(data.daily).toHaveLength(3);
  await request(app).get('/api/docs/').expect(200);
});
