import { readFileSync } from 'node:fs';

import request from 'supertest';
import { beforeEach, expect, it, vi } from 'vitest';

import { createApp } from '../../app.js';
import {
  fetchForecast,
  openMeteoForecastSchema,
} from './providers/open-meteo-forecast.provider.js';
import { weatherCache } from './weather.cache.js';
import {
  currentResponse,
  dailyResponse,
  hourlyResponse,
  overviewResponse,
} from './weather.schemas.js';

vi.mock('./providers/open-meteo-forecast.provider.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./providers/open-meteo-forecast.provider.js')>()),
  fetchForecast: vi.fn(),
}));

const app = createApp();
const raw = openMeteoForecastSchema.parse(
  JSON.parse(readFileSync(new URL('./fixtures/colombo.json', import.meta.url), 'utf8')),
);
const query = { lat: '6.9271', lon: '79.8612' };

beforeEach(async () => {
  await weatherCache.clear();
  vi.mocked(fetchForecast).mockReset();
  vi.mocked(fetchForecast).mockResolvedValue(raw);
});

it.each([
  ['/overview', overviewResponse],
  ['/current', currentResponse],
  ['/hourly', hourlyResponse],
  ['/forecast', dailyResponse],
] as const)('returns a normalized envelope and cache headers on %s', async (path, schema) => {
  const first = await request(app)
    .get('/api/weather' + path)
    .query(query)
    .expect(200)
    .expect('Cache-Control', 'no-store')
    .expect('X-Cache', 'MISS');
  const second = await request(app)
    .get('/api/weather' + path)
    .query(query)
    .expect(200)
    .expect('Cache-Control', 'no-store')
    .expect('X-Cache', 'HIT');

  expect(schema.parse(first.body).data.meta.cached).toBe(false);
  expect(schema.parse(second.body).data.meta.cached).toBe(true);
  expect(fetchForecast).toHaveBeenCalledOnce();
});

it.each([
  ['/overview?lat=91&lon=79', 'lat'],
  ['/overview?lat=6.9&lon=abc', 'lon'],
  ['/current?lon=79', 'lat'],
  ['/current?lat=&lon=79', 'lat'],
  ['/forecast?lat=6.9&lon=79&days=8', 'days'],
  ['/hourly?lat=6.9&lon=79&hours=49', 'hours'],
  ['/overview?lat=6.9&lon=79&unit=kelvin', 'unit'],
  ['/hourly?lat=6.9&lon=79&date=2026-02-30', 'date'],
  ['/hourly?lat=6.9&lon=79&date=19-12-2026', 'date'],
] as const)(
  'rejects invalid weather inputs %s before accessing the provider',
  async (path, field) => {
    const response = await request(app)
      .get('/api/weather' + path)
      .expect(400);
    expect(response.body).toMatchObject({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        details: expect.arrayContaining([
          expect.objectContaining({ path: field, source: 'query' }),
        ]),
      },
      requestId: response.headers['x-request-id'],
    });
    expect(fetchForecast).not.toHaveBeenCalled();
  },
);

it('registers all four forecast endpoints and response examples', async () => {
  const { body } = await request(app).get('/api/docs.json').expect(200);
  for (const path of ['overview', 'current', 'hourly', 'forecast']) {
    expect(body.paths[`/api/weather/${path}`].get.responses['200']).toMatchObject({
      content: { 'application/json': { schema: expect.any(Object) } },
    });
  }
  expect(body.components.schemas.WeatherOverview).toMatchObject({ type: 'object' });
  expect(
    body.paths['/api/weather/overview'].get.responses['200'].content['application/json'].schema
      .example,
  ).toMatchObject({ data: { location: { timezone: 'Asia/Colombo' } } });
});
