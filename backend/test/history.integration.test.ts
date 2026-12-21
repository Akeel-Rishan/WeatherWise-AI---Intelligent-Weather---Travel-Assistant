import pg from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';

import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { buildOpenApiDocument } from '../src/docs/openapi.js';
import { historicalExample } from '../src/modules/weather/historical.examples.js';
import { getHistorical } from '../src/modules/weather/historical.service.js';
import { addDays, daysBetweenInclusive } from '../src/modules/weather/lib/time.js';
import { unitsFor } from '../src/modules/weather/lib/units.js';
import { AppError } from '../src/utils/AppError.js';

vi.mock('../src/modules/weather/historical.service.js', async (original) => ({
  ...(await original<typeof import('../src/modules/weather/historical.service.js')>()),
  getHistorical: vi.fn(),
}));

const getWeather = vi.mocked(getHistorical);
const history = '/api/history';
const base = {
  location: {
    name: 'Colombo',
    admin1: 'Western Province',
    country: 'Sri Lanka',
    latitude: 6.927141,
    longitude: 79.861211,
  },
  startDate: '2026-12-01',
  endDate: '2026-12-03',
  notes: 'Example notes',
};

it('exports exactly the stored readings and all filtered summaries while the provider is unavailable', async () => {
  const first = await request(app)
    .post(history)
    .send({ ...base, notes: '=1+2' })
    .expect(201);
  await request(app)
    .post(history)
    .send({ ...base, unit: 'fahrenheit' })
    .expect(201);
  await request(app)
    .post(history)
    .send({ ...base, location: { ...base.location, name: 'Ella', latitude: 6.86 } })
    .expect(201);
  const id = first.body.data.id;
  getWeather.mockReset().mockRejectedValue(AppError.upstream());
  const data = (await request(app).get(`${history}/${id}`).expect(200)).body.data;
  const csv = await request(app)
    .get(`${history}/${id}/export`)
    .query({ format: 'csv' })
    .expect(200);
  const rows = csv.text.trimEnd().split('\r\n');
  const keys = rows[0].split(',');
  expect(
    rows.slice(1).map((row) => Number(row.split(',')[keys.indexOf('temperature_max_c')])),
  ).toEqual(data.daily.map((day: { temperatureMax: number }) => day.temperatureMax));
  const json = await request(app)
    .get(`${history}/${id}/export`)
    .query({ format: 'json' })
    .expect(200);
  expect(json.body).toMatchObject({ daily: data.daily, stats: data.stats });
  const filter = { dateFrom: base.endDate, unit: 'celsius', sortBy: 'locationName', order: 'desc' };
  const list = await request(app)
    .get(history)
    .query({ ...filter, pageSize: 50 })
    .expect(200);
  const exported = await request(app)
    .get(`${history}/export`)
    .query({ ...filter, format: 'json', pageSize: 1 })
    .expect(200);
  expect(exported.body.count).toBe(list.body.data.pagination.totalItems);
  expect(exported.body.records.map((row: { record: { id: string } }) => row.record.id)).toEqual(
    list.body.data.items.map((row: { id: string }) => row.id),
  );
  expect(getWeather).not.toHaveBeenCalled();
});

const connection = new pg.Client({ connectionString: process.env.DATABASE_URL_TEST });
const truncate = () => connection.query('TRUNCATE TABLE "public"."saved_weather_records"');
let app: ReturnType<typeof createApp>;

beforeAll(async () => {
  await connection.connect();
});
beforeEach(async () => {
  await truncate();
  app = createApp();
  getWeather.mockReset().mockImplementation(async ({ startDate, endDate, unit }) => {
    const days = daysBetweenInclusive(startDate, endDate);
    return {
      ...historicalExample,
      range: { startDate, endDate, days },
      unit,
      units: { ...unitsFor(unit), snowfall: 'cm' },
      daily: Array.from({ length: days }, (_, index) => ({
        ...historicalExample.daily[index % historicalExample.daily.length],
        date: addDays(startDate, index),
        temperatureMax: unit === 'fahrenheit' ? 92.1 : 33.4,
      })),
      meta: { ...historicalExample.meta, fetchedAt: new Date().toISOString() },
    };
  });
});
afterAll(async () => {
  try {
    await truncate();
  } finally {
    await connection.end();
  }
});

it('round-trips date-only columns and rejects duplicates, including simultaneous identical requests', async () => {
  const replies = await Promise.all([
    request(app).post(history).send(base),
    request(app).post(history).send(base),
  ]);
  expect(replies.map((reply) => reply.status).sort()).toEqual([201, 409]);
  const saved = replies.find((reply) => reply.status === 201)!.body.data;
  const conflict = replies.find((reply) => reply.status === 409)!.body;
  expect(saved).toMatchObject({
    startDate: base.startDate,
    endDate: base.endDate,
    days: 3,
    integrity: 'ok',
    location: { latitude: 6.9271, longitude: 79.8612, timezone: 'Asia/Colombo' },
  });
  expect(conflict.error).toMatchObject({ code: 'CONFLICT', details: { existingId: saved.id } });
  const duplicate = await request(app).post(history).send(base).expect(409);
  expect(duplicate.body.error.details.existingId).toBe(saved.id);
  const { body: alternate } = await request(app)
    .post(history)
    .send({ ...base, unit: 'fahrenheit' })
    .expect(201);
  expect(alternate.data.daily[0].temperatureMax).toBe(92.1);
  expect(alternate.data.units.temperature).toBe('°F');

  const { body: fetched } = await request(app)
    .get(history + '/' + saved.id)
    .expect(200);
  expect(fetched.data).toEqual(saved);
  const { rows } = await connection.query(
    'SELECT start_date::text, end_date::text FROM saved_weather_records WHERE id = $1',
    [saved.id],
  );
  expect(rows[0]).toEqual({ start_date: base.startDate, end_date: base.endDate });
});

it('lists literal searches and inclusive overlap with stable ties across pages', async () => {
  const ids: string[] = [];
  for (let index = 0; index < 25; index++) {
    const { body } = await request(app)
      .post(history)
      .send({
        ...base,
        location: {
          ...base.location,
          name: index % 2 === 0 ? 'Park' : 'CoLoMbO',
          latitude: 7 + index / 100,
        },
        unit: index % 2 ? 'fahrenheit' : 'celsius',
        notes: ['100% accurate', 'Station_A', 'Folder\\WX', 'ordinary'][index % 4],
        startDate: index < 20 ? '2026-12-01' : '2026-12-05',
        endDate: index < 20 ? '2026-12-03' : '2026-12-07',
      })
      .expect(201);
    ids.push(body.data.id);
  }
  // Make all records tie on the default sort key.
  await connection.query("UPDATE saved_weather_records SET created_at = '2026-12-19T04:30:00Z'");
  const pages = await Promise.all(
    [1, 2, 3].map((page) => request(app).get(history).query({ page }).expect(200)),
  );
  expect(pages[0].body.data.pagination).toEqual({
    page: 1,
    pageSize: 10,
    totalItems: 25,
    totalPages: 3,
    hasNext: true,
    hasPrev: false,
  });
  expect(pages.flatMap(({ body }) => body.data.items.map(({ id }: { id: string }) => id))).toEqual(
    ids.sort().reverse(),
  );
  expect(pages[0].body.data.items[0]).not.toHaveProperty('daily');
  for (const [q, count] of [
    ['%', 7],
    ['_', 6],
    ['\\', 6],
    ['colombo', 12],
  ] as const) {
    const { body } = await request(app).get(history).query({ q, pageSize: 50 }).expect(200);
    expect(body.data.pagination.totalItems).toBe(count);
  }
  for (const [query, count] of [
    [{ dateFrom: '2026-12-03', dateTo: '2026-12-05' }, 25],
    [{ dateFrom: '2026-12-05' }, 5],
    [{ dateTo: '2026-12-01' }, 20],
    [{ dateFrom: '2026-12-04', dateTo: '2026-12-04' }, 0],
    [{ unit: 'fahrenheit' }, 12],
  ] as const) {
    const { body } = await request(app).get(history).query(query).expect(200);
    expect(body.data.pagination.totalItems).toBe(count);
  }
  const { body: sorted } = await request(app)
    .get(history)
    .query({ sortBy: 'startDate', order: 'asc', pageSize: 50 })
    .expect(200);
  const startDates = sorted.data.items.map(({ startDate }: { startDate: string }) => startDate);
  expect(startDates).toEqual([...startDates].sort());
  const { body } = await request(app).get(history).query({ page: 99 }).expect(200);
  expect(body.data).toMatchObject({
    items: [],
    pagination: { totalItems: 25, hasPrev: true, hasNext: false },
  });
  expect(getWeather).toHaveBeenCalledTimes(25);
});

it('updates only changed data, preserves the old row during outages, and deletes', async () => {
  const { body } = await request(app).post(history).send(base).expect(201);
  const first = body.data;
  const path = history + '/' + first.id;
  getWeather.mockClear();

  const { body: edited } = await request(app)
    .patch(path)
    .send({ notes: 'Changed', location: { ...base.location, name: 'Colombo station' } })
    .expect(200);
  expect(edited.data).toMatchObject({
    notes: 'Changed',
    daily: first.daily,
    location: { name: 'Colombo station' },
  });
  expect(edited.data.updatedAt).not.toBe(first.updatedAt);
  expect(getWeather).not.toHaveBeenCalled();
  const { body: noChange } = await request(app).patch(path).send({ notes: 'Changed' }).expect(200);
  expect(noChange.data.updatedAt).toBe(edited.data.updatedAt);

  const { body: range } = await request(app)
    .patch(path)
    .send({ endDate: '2026-12-05' })
    .expect(200);
  expect(range.data.daily).toHaveLength(5);
  expect(getWeather).toHaveBeenCalledExactlyOnceWith(
    {
      startDate: '2026-12-01',
      endDate: '2026-12-05',
      lat: 6.9271,
      lon: 79.8612,
      unit: 'celsius',
    },
    { staleIfError: false },
  );
  getWeather.mockRejectedValueOnce(AppError.upstream()).mockRejectedValueOnce(AppError.upstream());
  await request(app).patch(path).send({ unit: 'fahrenheit' }).expect(502);
  await request(app)
    .post(path + '/refresh')
    .expect(502);
  expect(getWeather.mock.calls.at(-1)?.[1]).toEqual({ forceRefresh: true });
  const { body: unchanged } = await request(app).get(path).expect(200);
  expect(unchanged.data).toEqual(range.data);
  await request(app)
    .post(path + '/refresh')
    .expect(200);
  expect((await request(app).delete(path).expect(200)).body.data).toEqual({
    id: first.id,
    deleted: true,
  });
  await request(app).delete(path).expect(404);
});

it('enforces the SQL date constraint and projects the OpenAPI contract', async () => {
  const { body } = await request(app).post(history).send(base).expect(201);
  await expect(
    connection.query(
      `INSERT INTO saved_weather_records (
        id, location_name, latitude, longitude, start_date, end_date, unit, weather_data, fetched_at, updated_at
      )
      SELECT gen_random_uuid(), location_name, latitude, longitude, start_date, DATE '2026-11-30',
             unit, weather_data, fetched_at, updated_at
      FROM saved_weather_records WHERE id = $1`,
      [body.data.id],
    ),
  ).rejects.toMatchObject({ code: '23514', constraint: 'saved_weather_records_date_order' });
  const spec = buildOpenApiDocument();
  expect(Object.keys(spec.paths?.[history] ?? {})).toEqual(expect.arrayContaining(['get', 'post']));
});

it('enforces the cap when two different creates pass the preflight count together', async () => {
  const originalCap = env.MAX_SAVED_RECORDS;
  const implementation = getWeather.getMockImplementation();
  if (!implementation) throw new Error('Expected the historical fixture function');
  let release = () => {};
  const bothFetching = new Promise<void>((resolve) => {
    release = resolve;
  });
  let arriving = 0;
  getWeather.mockImplementation(async (...args) => {
    arriving++;
    if (arriving === 2) release();
    await bothFetching;
    return implementation(...args);
  });
  env.MAX_SAVED_RECORDS = 1;
  try {
    const outcomes = await Promise.all([
      request(app).post(history).send(base).timeout(4000),
      request(app)
        .post(history)
        .send({ ...base, unit: 'fahrenheit' })
        .timeout(4000),
    ]);
    expect(outcomes.map(({ status }) => status).sort()).toEqual([201, 409]);
    expect(outcomes.find(({ status }) => status === 409)?.body.error.message).toContain(
      'limit reached (1)',
    );
    expect((await request(app).get(history).expect(200)).body.data.pagination.totalItems).toBe(1);
    expect(getWeather).toHaveBeenCalledTimes(2);
  } finally {
    release();
    env.MAX_SAVED_RECORDS = originalCap;
  }
});
