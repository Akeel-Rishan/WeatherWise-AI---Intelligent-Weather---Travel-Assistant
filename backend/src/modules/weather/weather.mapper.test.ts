import { readFileSync } from 'node:fs';

import { expect, it } from 'vitest';

import { addDays } from './lib/time.js';
import { openMeteoForecastSchema } from './providers/open-meteo-forecast.provider.js';
import { mapForecast, nextHours } from './weather.mapper.js';

function fixture(name = 'colombo') {
  return openMeteoForecastSchema.parse(
    JSON.parse(readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), 'utf8')),
  );
}

it('normalizes the captured Colombo bundle and matches its current hour and date', () => {
  const { forecast, misaligned } = mapForecast(fixture());
  expect(misaligned).toEqual([]);
  expect(forecast.location).toMatchObject({
    timezone: 'Asia/Colombo',
    utcOffsetSeconds: 19_800,
    elevation: 9,
  });
  expect(forecast.current).toMatchObject({
    observedAt: '2026-12-19T01:45',
    observedAtUtc: '2026-12-18T20:15:00.000Z',
    isDay: false,
    temperature: 25.6,
    feelsLike: 28.6,
    humidity: 86,
    pressure: 1012,
    precipitationProbability: 0,
    uvIndex: 0,
    visibilityKm: 15.8,
    sunrise: '2026-12-19T06:15',
    sunset: '2026-12-19T17:59',
    daylightHours: 11.7,
    wind: { speed: 17.6, gusts: 38.2, directionCompass: 'NNE' },
    condition: { code: 3, icon: 'cloudy' },
  });
  expect(forecast.hourly).toHaveLength(48);
  expect(forecast.daily).toHaveLength(5);
  expect(forecast.daily[0]).toMatchObject({
    date: '2026-12-19',
    weekday: 'Sat',
    isToday: true,
    temperatureMax: 29.2,
    temperatureMin: 25,
  });
  expect(forecast.daily[1].isToday).toBe(false);
});

it('propagates null provider values and unknown codes', () => {
  const raw = fixture('colombo-partial');
  raw.current.weather_code = null;
  raw.hourly.temperature_2m = undefined;
  const { forecast } = mapForecast(raw);
  expect(forecast.current).toMatchObject({
    uvIndex: null,
    uvLevel: null,
    visibilityKm: null,
    precipitationProbability: null,
    condition: { label: 'Unknown' },
  });
  expect(forecast.hourly[1]).toMatchObject({
    temperature: null,
    uvIndex: null,
    visibilityKm: null,
    precipitationProbability: null,
  });
  expect(forecast.daily[0]).toMatchObject({
    uvIndexMax: null,
    uvLevel: null,
    precipitationProbabilityMax: null,
  });
});

it('uses the matching hourly slot when a current variable is absent', () => {
  const raw = fixture();
  delete raw.current.visibility;
  delete raw.current.uv_index;
  const { forecast } = mapForecast(raw);
  expect(forecast.current.visibilityKm).toBe(forecast.hourly[1].visibilityKm);
  expect(forecast.current.uvIndex).toBe(forecast.hourly[1].uvIndex);
});

it('uses the shortest present column and identifies both misaligned series', () => {
  const raw = fixture();
  raw.hourly.cloud_cover = [70, 80];
  raw.daily.sunrise = ['2026-12-19T06:15'];
  const { forecast, misaligned } = mapForecast(raw);
  expect(misaligned).toEqual(['hourly', 'daily']);
  expect(forecast.hourly).toHaveLength(2);
  expect(forecast.daily).toHaveLength(1);
});

it.each([
  ['2026-12-19T12:31', '2026-12-19T12:00', 3],
  ['2026-12-19T23:45', '2026-12-19T23:00', 3],
  ['2026-12-20T23:59', '2026-12-20T23:00', 1],
  ['2026-12-21T00:00', undefined, 0],
])('slices upcoming hours from %s', (current, first, count) => {
  const { forecast } = mapForecast(fixture());
  const items = nextHours(forecast.hourly, current, 3);
  expect(items).toHaveLength(count);
  expect(items[0]?.time).toBe(first);
});

it('uses the next available slot if the current hour is missing', () => {
  const { forecast } = mapForecast(fixture());
  const rows = forecast.hourly.filter(({ time }) => time !== '2026-12-19T12:00');
  expect(nextHours(rows, '2026-12-19T12:31', 1)[0].time).toBe('2026-12-19T13:00');
});

it.each([
  { timezone: 'Pacific/Auckland', offset: 46_800, today: '2026-12-19', hour: '09:15', shift: 0 },
  {
    timezone: 'America/Los_Angeles',
    offset: -28_800,
    today: '2026-12-18',
    hour: '12:15',
    shift: -1,
  },
])(
  'marks today in $timezone using the provider local date',
  ({ timezone, offset, today, hour, shift }) => {
    const raw = fixture();
    raw.timezone = timezone;
    raw.utc_offset_seconds = offset;
    raw.current.time = `${today}T${hour}`;
    raw.daily.time = raw.daily.time.map((date) => (date === null ? null : addDays(date, shift)));
    const { forecast } = mapForecast(raw);
    expect(forecast.current.observedAtUtc).toBe('2026-12-18T20:15:00.000Z');
    expect(forecast.daily[0]).toMatchObject({ date: today, isToday: true });
    expect(forecast.daily[1].isToday).toBe(false);
  },
);
