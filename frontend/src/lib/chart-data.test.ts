import { expect, it } from 'vitest';

import { aucklandWeather, colomboWeather, nullForecast } from '@/test/fixtures/weather/fixtures';

import {
  buildDailyChartRows,
  buildHourlyChartRows,
  getChartRowLabel,
  getTemperatureDomain,
  summarizeRange,
} from './chart-data';

it('keeps forecast values and labels local and marks only the current full hour', () => {
  const hourly = buildHourlyChartRows(aucklandWeather.hourly, {
    nowLocalIso: aucklandWeather.current.observedAt,
  });
  expect(hourly[0]).toMatchObject({
    time: '2026-12-19T18:00',
    label: '6 PM',
    isNow: true,
    temperature: 22.4,
    precipitationProbability: 22,
  });
  expect(hourly.filter((row) => row.isNow)).toHaveLength(1);
  const wrongDay = buildHourlyChartRows(aucklandWeather.hourly, {
    nowLocalIso: '2026-12-18T18:00',
  });
  expect(wrongDay.filter((row) => row.isNow)).toHaveLength(0);
  const daily = buildDailyChartRows(colomboWeather.daily);
  expect(daily[0]).toMatchObject({
    label: 'Sat 19',
    tempMax: 29.4,
    tempMin: 24.8,
    date: '2026-12-19',
  });
  expect(getChartRowLabel(hourly[0])).toBe('6 PM, 19 Dec');
});

it('retains nulls and provides a padded valid domain even with no temperatures', () => {
  const hourly = buildHourlyChartRows(nullForecast.hourly);
  expect(hourly[0]).toMatchObject({
    temperature: null,
    feelsLike: null,
    precipitation: null,
    precipitationProbability: null,
    windSpeed: null,
  });
  const daily = buildDailyChartRows(nullForecast.daily);
  expect(daily[0]).toMatchObject({
    tempMin: null,
    tempMax: null,
    precipitationSum: null,
    precipitationProbabilityMax: null,
  });
  expect(getTemperatureDomain(hourly, ['temperature', 'feelsLike'])).toEqual([0, 10]);
  expect(
    getTemperatureDomain(
      [{ temperature: 26.4 }, { temperature: null }, { temperature: 29.1 }],
      ['temperature'],
    ),
  ).toEqual([24, 32]);
  expect(summarizeRange(hourly)).toEqual({
    minTemp: null,
    maxTemp: null,
    totalPrecipitation: null,
    peakRainProbability: null,
  });
});

it('summarizes one reading and resolves equal rain peaks to the earliest local time', () => {
  const [first, second] = buildHourlyChartRows(colomboWeather.hourly);
  const single = { ...first, temperature: 27, precipitation: 0, precipitationProbability: 0 };
  expect(summarizeRange([single])).toEqual({
    minTemp: 27,
    maxTemp: 27,
    totalPrecipitation: 0,
    peakRainProbability: { value: 0, label: first.label },
  });
  expect(
    summarizeRange([
      { ...second, temperature: 30, precipitation: 0.1, precipitationProbability: 60 },
      { ...first, temperature: 23, precipitation: 0.2, precipitationProbability: 60 },
    ]),
  ).toEqual({
    minTemp: 23,
    maxTemp: 30,
    totalPrecipitation: 0.3,
    peakRainProbability: { value: 60, label: first.label },
  });
});
