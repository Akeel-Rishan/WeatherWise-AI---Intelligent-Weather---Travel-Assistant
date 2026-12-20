import { describe, expect, it } from 'vitest';

import { popularLocations } from '@/config/popular-locations';
import {
  buildExplorerParams,
  parseExplorerLocation,
  parseExplorerParams,
} from '@/lib/historical/search-params';
import { locationSchema } from '@/types/location';

import { mapCamera, shouldAnimate } from './camera';
import {
  clampLatitude,
  isValidPoint,
  normalizeLongitude,
  normalizePoint,
  parsePinParam,
  roundCoord,
  spokenCoordinates,
  toPinParam,
} from './geo';
import { buildPointLocation } from './point-location';

describe('map camera', () => {
  it.each([
    ['selected', 10],
    ['pin', 10],
    ['locate', 12],
    ['preview', 9],
  ] as const)(
    'uses the %s camera zoom and keeps the target within the map bounds',
    (target, zoom) => {
      expect(mapCamera({ lat: -89, lon: 80 }, target)).toEqual({
        center: { lat: -85, lng: 80 },
        zoom,
      });
    },
  );
  it('defaults to Sri Lanka and honors reduced motion', () => {
    expect(mapCamera(null)).toEqual({ center: { lat: 7.8731, lng: 80.7718 }, zoom: 7 });
    expect(shouldAnimate(true)).toBe(false);
    expect(shouldAnimate(false)).toBe(true);
  });
});

describe('map coordinates', () => {
  it.each([
    [0, 0],
    [179.9, 179.9],
    [180, -180],
    [190, -170],
    [-190, 170],
    [360, 0],
    [540, -180],
    [-540, -180],
  ])('normalizes longitude %s to %s', (input, expected) => {
    expect(normalizeLongitude(input)).toBe(expected);
  });
  it('rounds the antimeridian consistently, clamps the latitude and never returns negative zero', () => {
    expect(clampLatitude(-100)).toBe(-90);
    expect(clampLatitude(100)).toBe(90);
    expect(roundCoord(-0.00001)).toBe(0);
    expect(normalizePoint({ lat: 10.98765, lng: 179.99999 })).toEqual({ lat: 10.9877, lon: -180 });
    expect(isValidPoint({ lat: NaN, lon: 0 })).toBe(false);
    expect(spokenCoordinates({ lat: -1, lon: -2 })).toBe('1.0000 south, 2.0000 west');
  });
  it.each(['', '6.9', 'NaN,0', '1,2,3', '91,80', '0,-180.1', '0,', '1e1,2', '0x12,3'])(
    'rejects the invalid pin %s',
    (value) => {
      expect(parsePinParam(value)).toBeNull();
    },
  );
  it('round trips pins when a URL is shared', () => {
    const point = { lat: 6.9271, lon: 79.8612 };
    expect(parsePinParam(toPinParam(point))).toEqual(point);
    expect(parsePinParam('0, 180')).toEqual({ lat: 0, lon: -180 });
  });
});

it('uses reverse identity but keeps the actual rounded pin and enriches weather metadata', () => {
  const reverse = { ...popularLocations[0], timezone: null, elevation: null };
  const result = buildPointLocation({
    lat: 6.93219,
    lon: 79.86724,
    reverse,
    weather: { timezone: 'Asia/Colombo', elevation: 8 },
  });
  expect(locationSchema.parse(result)).toMatchObject({
    id: 'coord:6.9322,79.8672',
    name: reverse.name,
    countryCode: reverse.countryCode,
    latitude: 6.9322,
    longitude: 79.8672,
    timezone: 'Asia/Colombo',
    elevation: 8,
    source: 'coordinates',
  });
});

it('uses a safe fallback and builds a location-only History link', () => {
  const point = { lat: 0, lon: 80 };
  for (const reverse of [null, { ...popularLocations[0], name: 'Unnamed location' }]) {
    expect(buildPointLocation({ ...point, reverse })).toMatchObject({
      name: 'Dropped pin',
      displayName: '0.0000°N, 80.0000°E',
    });
  }
  const query = buildExplorerParams({ location: buildPointLocation(point) });
  expect(query.has('start')).toBe(false);
  expect(query.has('end')).toBe(false);
  expect(parseExplorerParams(query)).toBeNull();
  expect(parseExplorerLocation(query)).toMatchObject({
    latitude: 0,
    longitude: 80,
    name: 'Dropped pin',
  });
});
