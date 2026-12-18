import request from 'supertest';
import { beforeEach, expect, it, vi } from 'vitest';

import { createApp } from '../../app.js';
import { locationCache } from './locations.cache.js';
import { mapOpenMeteo } from './locations.mapper.js';
import { searchOpenMeteo } from './providers/open-meteo-geocoding.provider.js';

vi.mock('./providers/open-meteo-geocoding.provider.js', () => ({ searchOpenMeteo: vi.fn() }));
vi.mock('./providers/nominatim.provider.js', () => ({
  searchNominatim: vi.fn(),
  reverseNominatim: vi.fn(),
}));

const app = createApp();
const london = mapOpenMeteo({
  id: 2643743,
  name: 'London',
  latitude: 51.50853,
  longitude: -0.12574,
  admin1: 'England',
  country: 'United Kingdom',
  country_code: 'GB',
});

beforeEach(async () => {
  await locationCache.clear();
  vi.mocked(searchOpenMeteo).mockReset();
  vi.mocked(searchOpenMeteo).mockResolvedValue([london]);
});

it('returns the standard envelope and flips X-Cache from MISS to HIT', async () => {
  const first = await request(app)
    .get('/api/locations/search?q=London')
    .expect(200)
    .expect('X-Cache', 'MISS');
  const second = await request(app)
    .get('/api/locations/search?q=London')
    .expect(200)
    .expect('X-Cache', 'HIT');
  expect(first.body).toEqual({
    success: true,
    data: {
      query: 'London',
      results: [london],
      count: 1,
      source: 'open-meteo',
      cached: false,
      stale: false,
    },
  });
  expect(second.body.data.cached).toBe(true);
  expect(searchOpenMeteo).toHaveBeenCalledOnce();
});

it.each([
  ['/search', 'q'],
  ['/search?q=a', 'q'],
  ['/search?q=London&limit=50', 'limit'],
  ['/search?q=999%2C999', 'q'],
  ['/reverse?lon=0', 'lat'],
  ['/reverse?lat=91&lon=0', 'lat'],
  ['/reverse?lat=abc&lon=0', 'lat'],
  ['/reverse?lat=&lon=0', 'lat'],
])('rejects invalid location requests %s', async (url, path) => {
  const response = await request(app)
    .get('/api/locations' + url)
    .expect(400);
  expect(response.body).toMatchObject({
    success: false,
    error: {
      code: 'VALIDATION_ERROR',
      details: expect.arrayContaining([expect.objectContaining({ source: 'query', path })]),
    },
    requestId: response.headers['x-request-id'],
  });
  if (url.includes('999')) expect(response.text).toContain('Latitude must be between -90 and 90');
  expect(searchOpenMeteo).not.toHaveBeenCalled();
});

it('registers both operations and normalized schemas in Swagger', async () => {
  const response = await request(app).get('/api/docs.json').expect(200);
  expect(response.body.paths['/api/locations/search'].get).toMatchObject({
    parameters: expect.arrayContaining([
      expect.objectContaining({ name: 'q', required: true }),
      expect.objectContaining({
        name: 'language',
        schema: expect.objectContaining({ pattern: '^[A-Za-z]{2}$' }),
      }),
    ]),
    responses: { 502: { $ref: '#/components/responses/UpstreamError' } },
  });
  expect(response.body.paths['/api/locations/reverse'].get).toMatchObject({
    parameters: expect.arrayContaining([expect.objectContaining({ name: 'lat', required: true })]),
  });
  expect(response.body.components.schemas.Location).toMatchObject({ type: 'object' });
});
