import { readFileSync } from 'node:fs';

import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { env } from '../../config/env.js';
import { AppError } from '../../utils/AppError.js';
import { locationCache } from './locations.cache.js';
import { mapOpenMeteo } from './locations.mapper.js';
import { openMeteoPayload } from './locations.schemas.js';
import { reverseGeocode, searchLocations } from './locations.service.js';
import type { Location } from './locations.types.js';
import { reverseNominatim, searchNominatim } from './providers/nominatim.provider.js';
import { searchOpenMeteo } from './providers/open-meteo-geocoding.provider.js';

vi.mock('./providers/open-meteo-geocoding.provider.js', () => ({ searchOpenMeteo: vi.fn() }));
vi.mock('./providers/nominatim.provider.js', () => ({
  searchNominatim: vi.fn(),
  reverseNominatim: vi.fn(),
}));

const { results = [] } = openMeteoPayload.parse(
  JSON.parse(readFileSync(new URL('./fixtures/open-meteo-london.json', import.meta.url), 'utf8')),
);
const primary = results.map(mapOpenMeteo);
const osm: Location = { ...primary[0], id: 'osm:node:1', source: 'nominatim', timezone: null };
const request = { query: 'London', limit: 5, language: 'en' };

beforeEach(async () => {
  await locationCache.clear();
  vi.resetAllMocks();
  env.ENABLE_NOMINATIM_FALLBACK = true;
  vi.mocked(searchOpenMeteo).mockResolvedValue(primary);
  vi.mocked(searchNominatim).mockResolvedValue([]);
  vi.mocked(reverseNominatim).mockResolvedValue(osm);
});

afterEach(() => vi.useRealTimers());

it('preserves distinct London ranking and chooses the more populated near-duplicate', async () => {
  const duplicate = {
    ...primary[0],
    id: 'om:other',
    latitude: primary[0].latitude + 0.01,
    population: 1,
  };
  vi.mocked(searchOpenMeteo).mockResolvedValue([duplicate, primary[1], primary[0], primary[2]]);
  const { data, cacheStatus } = await searchLocations(request);

  expect(data.results.map(({ id }) => id)).toEqual(primary.slice(0, 3).map(({ id }) => id));
  expect(data).toMatchObject({ count: 3, source: 'open-meteo', cached: false });
  expect(cacheStatus).toBe('MISS');
  expect(searchNominatim).not.toHaveBeenCalled();
});

it.each(['empty', 'failed'])('uses Nominatim when the primary is %s', async (mode) => {
  if (mode === 'empty') vi.mocked(searchOpenMeteo).mockResolvedValue([]);
  else vi.mocked(searchOpenMeteo).mockRejectedValue(AppError.upstream());
  vi.mocked(searchNominatim).mockResolvedValue([osm]);

  expect((await searchLocations(request)).data).toMatchObject({
    source: 'nominatim',
    results: [osm],
  });
  expect(searchNominatim).toHaveBeenCalledWith(request);
});

it('returns an empty result when both providers return nothing', async () => {
  vi.mocked(searchOpenMeteo).mockResolvedValue([]);
  expect((await searchLocations(request)).data).toMatchObject({
    source: 'none',
    results: [],
    count: 0,
  });
  expect(searchNominatim).toHaveBeenCalledOnce();
});

it('skips fallback when disabled, during typeahead, and for two-character searches', async () => {
  vi.mocked(searchOpenMeteo).mockResolvedValue([]);
  env.ENABLE_NOMINATIM_FALLBACK = false;
  expect((await searchLocations(request)).data.results).toEqual([]);

  env.ENABLE_NOMINATIM_FALLBACK = true;
  expect((await searchLocations({ ...request, query: 'Lo' })).data.results).toEqual([]);
  expect((await searchLocations({ ...request, autocomplete: true })).data.results).toEqual([]);
  expect(searchNominatim).not.toHaveBeenCalled();
});

it('serves retained stale data when both providers fail and errors for an uncached key', async () => {
  vi.useFakeTimers();
  const now = Date.now();
  await searchLocations(request);
  vi.setSystemTime(now + env.GEOCODE_CACHE_TTL_MS + 1);
  vi.mocked(searchOpenMeteo).mockRejectedValue(AppError.upstream());
  vi.mocked(searchNominatim).mockRejectedValue(AppError.upstream());

  const stale = await searchLocations(request);
  expect(stale).toMatchObject({
    data: { results: primary, cached: true, stale: true },
    cacheStatus: 'STALE',
  });
  await expect(searchLocations({ ...request, query: 'Colombo' })).rejects.toMatchObject({
    code: 'UPSTREAM_ERROR',
  });
});

it('retains positive results longer than empty results and preserves each caller query', async () => {
  vi.useFakeTimers();
  const now = Date.now();
  vi.mocked(searchOpenMeteo).mockResolvedValueOnce([]).mockResolvedValue(primary);
  const negative = { ...request, query: 'nonexistent place' };
  await searchLocations(negative);
  await searchLocations(request);
  vi.setSystemTime(now + 299_999);
  expect((await searchLocations(negative)).cacheStatus).toBe('HIT');
  vi.setSystemTime(now + 300_001);
  expect((await searchLocations(negative)).cacheStatus).toBe('MISS');
  expect(await searchLocations({ ...request, query: ' london ' })).toMatchObject({
    cacheStatus: 'HIT',
    data: { cached: true, query: 'london' },
  });
});

it('rounds reverse coordinates for both the provider and cache key', async () => {
  expect(
    (await reverseGeocode({ lat: 7.290649, lon: 80.633731, language: 'EN' })).data.cached,
  ).toBe(false);
  expect(
    (await reverseGeocode({ lat: 7.290601, lon: 80.633704, language: 'en' })).data.cached,
  ).toBe(true);
  expect(reverseNominatim).toHaveBeenCalledExactlyOnceWith({
    lat: 7.2906,
    lon: 80.6337,
    language: 'en',
  });
});

it('returns a coordinate placeholder for ocean or failed reverse lookups and caches only the ocean result', async () => {
  vi.mocked(reverseNominatim).mockResolvedValueOnce(null).mockRejectedValue(AppError.upstream());
  const ocean = { lat: 0, lon: -30, language: 'en' };
  const failed = { lat: 1, lon: 1, language: 'en' };

  const first = await reverseGeocode(ocean);
  expect(first.data.location).toMatchObject({
    id: 'coord:0.0000,-30.0000',
    name: 'Unnamed location',
    displayName: '0.0000°N, 30.0000°W',
  });
  expect((await reverseGeocode(ocean)).cacheStatus).toBe('HIT');
  expect((await reverseGeocode(failed)).data.location.source).toBe('coordinates');
  expect((await reverseGeocode(failed)).cacheStatus).toBe('MISS');
  expect(reverseNominatim).toHaveBeenCalledTimes(3);
});
