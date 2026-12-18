import { readFileSync } from 'node:fs';

import { expect, it } from 'vitest';

import { mapNominatim, mapOpenMeteo } from './locations.mapper.js';
import { nominatimResult, openMeteoPayload, openMeteoResult } from './locations.schemas.js';

function fixture(name: string): unknown {
  return JSON.parse(readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), 'utf8'));
}

it('maps London from the captured Open-Meteo response', () => {
  const { results = [] } = openMeteoPayload.parse(fixture('open-meteo-london'));
  expect(mapOpenMeteo(results[0])).toEqual({
    id: 'om:2643743',
    name: 'London',
    admin1: 'England',
    admin2: 'Greater London',
    country: 'United Kingdom',
    countryCode: 'GB',
    latitude: 51.50853,
    longitude: -0.12574,
    timezone: 'Europe/London',
    elevation: 25,
    population: 8961989,
    displayName: 'London, England, United Kingdom',
    source: 'open-meteo',
  });
});

it('fills missing Open-Meteo metadata with null and de-duplicates its label', () => {
  const value = openMeteoResult.parse({
    id: 1,
    name: 'Paris',
    admin1: 'Paris',
    country: 'France',
    latitude: 48,
    longitude: 2,
  });
  expect(mapOpenMeteo(value)).toMatchObject({
    countryCode: null,
    timezone: null,
    elevation: null,
    admin2: null,
    population: null,
    displayName: 'Paris, France',
  });
});

it('maps Nominatim string coordinates and prefers its city in reverse results', () => {
  const place = nominatimResult.parse(fixture('nominatim-kandy'));
  expect(mapNominatim(place, true)).toMatchObject({
    id: 'osm:node:2908772560',
    name: 'Kandy',
    displayName: 'Kandy, Central Province, Sri Lanka',
    latitude: 7.2931208,
    longitude: 80.6350358,
    countryCode: 'LK',
    timezone: null,
  });
});

it('deduplicates Nominatim labels and discards results with absent coordinates', () => {
  expect(
    mapNominatim(
      nominatimResult.parse({
        name: 'Paris',
        lat: '48.8',
        lon: '2.3',
        display_name: 'Paris, Paris, France',
      }),
    ),
  ).toMatchObject({ displayName: 'Paris, France', admin1: null });
  expect(
    mapNominatim(nominatimResult.parse({ place_id: 42, display_name: 'Incomplete' })),
  ).toBeNull();
});
