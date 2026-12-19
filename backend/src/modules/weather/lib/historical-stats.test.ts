import { expect, it } from 'vitest';

import { mergeHistoricalRows } from '../historical.mapper.js';
import type { HistoricalDailyRecord } from '../historical.types.js';
import { buildHistoricalStats, formatHistoricalTemperatureStats } from './historical-stats.js';
import { buildHistoricalSummary } from './historical-summary.js';
import { unitsFor } from './units.js';
import { getWeatherCondition } from './weather-codes.js';

const range = { startDate: '2026-12-01', endDate: '2026-12-03', days: 3 };
const options = { rainyDayThresholdMm: 1 };
const days = mergeHistoricalRows(range, range.endDate, undefined, undefined);
const units = { ...unitsFor('celsius'), snowfall: 'cm' } as const;

it('uses only measured values, inclusive rainfall thresholds, earliest ties and daily-mean fallback', () => {
  const records: HistoricalDailyRecord[] = [
    {
      ...days[2],
      temperatureMax: 32,
      temperatureMin: 26,
      precipitationSum: 1.1,
      windSpeedMax: 25,
      condition: getWeatherCondition(61, true),
      origin: 'recent-model',
      provisional: true,
    },
    {
      ...days[1],
      temperatureMax: 32,
      temperatureMin: 24,
      temperatureMean: 27.7,
      precipitationSum: 1,
      windGustsMax: 41,
      condition: getWeatherCondition(61, true),
    },
    {
      ...days[0],
      temperatureMax: 32,
      temperatureMin: 24,
      precipitationSum: 0.9,
      windSpeedMax: 25,
      condition: getWeatherCondition(2, true),
    },
  ];
  const stats = buildHistoricalStats(records, options);
  expect(stats).toMatchObject({
    coverage: { daysRequested: 3, daysWithData: 3, daysMissing: 0 },
    temperature: {
      min: { value: 24, date: days[0].date },
      max: { value: 32, date: days[0].date },
      meanMax: 32,
    },
    precipitation: {
      total: 3,
      rainyDays: 2,
      dryDays: 1,
      wettestDay: { date: days[2].date, value: 1.1 },
      averagePerDay: 1,
    },
    wind: {
      maxSpeed: { date: days[0].date, value: 25 },
      maxGust: { date: days[1].date, value: 41 },
    },
    conditions: [
      { category: 'rain', days: 2 },
      { category: 'cloudy', days: 1 },
    ],
    provisionalDays: 1,
  });
  expect(stats.temperature.mean).toBeCloseTo((29 + 27.7 + 28) / 3);
  expect(formatHistoricalTemperatureStats(stats.temperature, 'fahrenheit')).toMatchObject({
    min: { value: 75.2, date: days[0].date },
    mean: 82.8,
  });
  const tie = buildHistoricalStats(
    [
      { ...days[2], precipitationSum: 1.1 },
      { ...days[1], precipitationSum: 1.1 },
    ],
    options,
  );
  expect(tie.precipitation.wettestDay?.date).toBe(days[1].date);
});

it('keeps missing data distinct from zero and excludes sunshine-only rows from coverage', () => {
  const noWeather = { ...days[0], sunrise: '2026-12-01T06:06', daylightHours: 11.7 };
  const stats = buildHistoricalStats([noWeather, days[1]], options);
  expect(stats).toMatchObject({
    coverage: { daysRequested: 2, daysWithData: 0, daysMissing: 2 },
    temperature: { min: null, max: null, mean: null, meanMax: null, meanMin: null },
    precipitation: {
      total: null,
      rainyDays: null,
      dryDays: null,
      wettestDay: null,
      averagePerDay: null,
    },
    wind: { maxSpeed: null, maxGust: null },
    conditions: [],
  });
  expect(
    buildHistoricalStats([noWeather, { ...days[1], precipitationSum: 0 }], options),
  ).toMatchObject({
    coverage: { daysRequested: 2, daysWithData: 1, daysMissing: 1 },
    precipitation: { total: 0, rainyDays: 0, dryDays: 1 },
  });
});

it('builds stable summaries for rain, no rain, no data, single day, and provisional Fahrenheit data', () => {
  const records = [
    {
      ...days[0],
      temperatureMin: 24,
      temperatureMax: 32,
      temperatureMean: 28,
      precipitationSum: 2,
    },
    { ...days[1], precipitationSum: 0 },
    { ...days[2], precipitationSum: 1, provisional: true },
  ];
  const stats = buildHistoricalStats(records, options);
  expect(buildHistoricalSummary({ range, units, stats })).toBe(
    'Between 1 Dec 2026 and 3 Dec 2026, temperatures ranged from 24.0°C to 32.0°C with an average of 28.0°C. Precipitation reached the rainy-day threshold on 2 of 3 days, totalling 3 mm, with the wettest day on 1 Dec 2026 (2 mm). The most recent day is provisional model data and may be revised.',
  );
  const single = { ...range, endDate: range.startDate, days: 1 };
  const dry = buildHistoricalStats([{ ...records[0], precipitationSum: 0 }], options);
  dry.temperature = formatHistoricalTemperatureStats(dry.temperature, 'fahrenheit');
  expect(
    buildHistoricalSummary({
      range: single,
      units: { ...units, ...unitsFor('fahrenheit') },
      stats: dry,
    }),
  ).toBe(
    'On 1 Dec 2026, temperatures ranged from 75.2°F to 89.6°F with an average of 82.4°F. No precipitation was recorded.',
  );
  expect(buildHistoricalSummary({ range, units, stats: buildHistoricalStats(days, options) })).toBe(
    'Between 1 Dec 2026 and 3 Dec 2026, no historical weather data was available. Each requested date is included with missing weather values.',
  );
});
