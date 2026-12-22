import { forecastFor, resolveWorld } from '../../test/fakes/world/forecast.js';
import { places, type PlaceKey } from '../../test/fakes/world/places.js';
import type { Unit } from '../schema.js';
import type { ClaimClass, Fact } from '../scoring/claims.js';

const degrees = (value: number, unit: Unit) =>
  unit === 'fahrenheit' ? (value * 9) / 5 + 32 : value;

export function factsForWeather(
  key: PlaceKey,
  unit: Unit,
  when: 'current' | 'today' | 'tomorrow' | 'this_weekend' = 'current',
) {
  const raw = forecastFor(key);
  const facts: Fact[] = [];
  function add(kind: ClaimClass, values: ReadonlyArray<number | null>) {
    for (const number of values) {
      if (number === null) continue;
      facts.push(
        kind === 'temperature'
          ? { kind, value: degrees(number, unit), unit: unit === 'fahrenheit' ? '°F' : '°C' }
          : { kind, value: number },
      );
    }
  }
  const first = when === 'tomorrow' ? 1 : 0;
  const last = when === 'this_weekend' ? 2 : first + 1;
  const slice = <T>(values: T[]) => values.slice(first, last);
  const hours = <T>(values: T[]) => values.slice(first * 24, last * 24);
  add('temperature', [
    raw.current.temperature_2m,
    raw.current.apparent_temperature,
    ...slice(raw.daily.temperature_2m_max),
    ...slice(raw.daily.temperature_2m_min),
    ...(when === 'current'
      ? []
      : [...hours(raw.hourly.temperature_2m), ...hours(raw.hourly.apparent_temperature)]),
  ]);
  add('percent', [
    raw.current.relative_humidity_2m,
    raw.current.cloud_cover,
    ...slice(raw.daily.precipitation_probability_max),
    ...hours(raw.hourly.precipitation_probability),
  ]);
  add('speed', [
    raw.current.wind_speed_10m,
    raw.current.wind_gusts_10m,
    ...slice(raw.daily.wind_speed_10m_max),
    ...slice(raw.daily.wind_gusts_10m_max),
  ]);
  add('precipitation', [raw.current.precipitation, ...slice(raw.daily.precipitation_sum)]);
  add('pressure', [raw.current.pressure_msl]);
  add('uv', [
    raw.current.uv_index,
    ...slice(raw.daily.uv_index_max),
    ...hours(raw.hourly.uv_index),
  ]);
  const time = (label: string) => Number(label.slice(11, 13)) * 60 + Number(label.slice(14, 16));
  add('time', [
    time(raw.current.time),
    ...slice(raw.daily.sunrise).map(time),
    ...slice(raw.daily.sunset).map(time),
  ]);
  if (when !== 'current') {
    const chances = hours(raw.hourly.precipitation_probability);
    const labels = hours(raw.hourly.time);
    const rain = chances.flatMap((value) => value ?? []);
    if (rain.length) {
      const peak = Math.max(...rain);
      const lowRain = Math.min(...rain);
      add(
        'time',
        labels.flatMap((label, index) => {
          const chance = chances[index];
          return chance === peak || chance === lowRain ? [time(label)] : [];
        }),
      );
    }
  }
  return facts;
}

function numbers(value: unknown) {
  return Array.isArray(value)
    ? value.filter((item): item is number => typeof item === 'number')
    : [];
}

export function factsForHistory(key: PlaceKey, start: string, end: string, unit: Unit): Fact[] {
  const { lat, lon } = places[key];
  const url = new URL('http://127.0.0.1/v1/archive');
  url.search = new URLSearchParams({
    start_date: start,
    end_date: end,
    latitude: String(lat),
    longitude: String(lon),
  }).toString();
  const raw = resolveWorld(url);
  if (!raw || !('daily' in raw)) return [];
  const columns: Record<string, unknown> = raw.daily;
  const lows = numbers(columns.temperature_2m_min);
  const highs = numbers(columns.temperature_2m_max);
  const averages = numbers(columns.temperature_2m_mean);
  const rain = numbers(columns.precipitation_sum);
  const average = averages.reduce((sum, value) => sum + value, 0) / averages.length;
  return [
    ...[...lows, ...highs, average, ...averages].filter(Number.isFinite).map((n): Fact => ({
      kind: 'temperature',
      value: degrees(n, unit),
      unit: unit === 'fahrenheit' ? '°F' : '°C',
    })),
    ...[...rain, rain.reduce((sum, n) => sum + n, 0)].map((value): Fact => ({
      kind: 'precipitation',
      value,
    })),
    ...numbers(columns.wind_speed_10m_max).map((value): Fact => ({ kind: 'speed', value })),
  ];
}
