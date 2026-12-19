import type { HistoricalDailyRecord, HistoricalStats } from '../historical.types.js';
import type { TemperatureUnit, WeatherCondition } from '../weather.types.js';
import { convertTemperature } from './units.js';

type Record = HistoricalDailyRecord;
type DatedValue = { date: string; value: number };
type TemperatureStats = HistoricalStats['temperature'];

export function hasWeatherData(record: Record): boolean {
  // Sunrise, sunset and daylight can be computed even when reanalysis is unavailable.
  return [
    record.condition.code,
    record.temperatureMax,
    record.temperatureMin,
    record.temperatureMean,
    record.feelsLikeMax,
    record.feelsLikeMin,
    record.precipitationSum,
    record.rainSum,
    record.snowfallSum,
    record.precipitationHours,
    record.windSpeedMax,
    record.windGustsMax,
  ].some((value) => value !== null);
}

function measure(records: readonly Record[], read: (day: Record) => number | null): DatedValue[] {
  return records.flatMap((record) => {
    const value = read(record);
    return value === null ? [] : [{ date: record.date, value }];
  });
}

function sum(values: DatedValue[]): number {
  return values.reduce((total, { value }) => total + value, 0);
}

function mean(values: DatedValue[]): number | null {
  return values.length ? sum(values) / values.length : null;
}

function extreme(values: DatedValue[], direction: 1 | -1): DatedValue | null {
  return values.reduce<DatedValue | null>((best, current) => {
    if (best === null || (current.value - best.value) * direction > 0) return current;
    return current.value === best.value && current.date < best.date ? current : best;
  }, null);
}

function dailyMean(record: Record): number | null {
  if (record.temperatureMean !== null) return record.temperatureMean;
  const { temperatureMax, temperatureMin } = record;
  return temperatureMax === null || temperatureMin === null
    ? null
    : (temperatureMax + temperatureMin) / 2;
}

function conditions(records: readonly Record[]): HistoricalStats['conditions'] {
  const counts = new Map<WeatherCondition['category'], number>();
  for (const { condition } of records) {
    if (condition.icon === 'unknown') continue;
    counts.set(condition.category, (counts.get(condition.category) ?? 0) + 1);
  }
  return [...counts]
    .map(([category, days]) => ({ category, days }))
    .sort((left, right) => right.days - left.days || (left.category < right.category ? -1 : 1));
}

function millimeters(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function buildHistoricalStats(
  records: readonly Record[],
  { rainyDayThresholdMm }: { rainyDayThresholdMm: number },
): HistoricalStats {
  const daysWithData = records.filter(hasWeatherData).length;
  const lows = measure(records, (day) => day.temperatureMin);
  const highs = measure(records, (day) => day.temperatureMax);
  const precipitation = measure(records, (day) => day.precipitationSum);
  const total = precipitation.length ? millimeters(sum(precipitation)) : null;
  const rainyDays = precipitation.filter(({ value }) => value >= rainyDayThresholdMm).length;

  return {
    coverage: {
      daysRequested: records.length,
      daysWithData,
      daysMissing: records.length - daysWithData,
    },
    temperature: {
      min: extreme(lows, -1),
      max: extreme(highs, 1),
      mean: mean(measure(records, dailyMean)),
      meanMax: mean(highs),
      meanMin: mean(lows),
    },
    precipitation: {
      total,
      rainyDays: total === null ? null : rainyDays,
      dryDays: total === null ? null : precipitation.length - rainyDays,
      rainyDayThresholdMm,
      wettestDay: extreme(precipitation, 1),
      averagePerDay: total === null ? null : millimeters(sum(precipitation) / precipitation.length),
    },
    wind: {
      maxSpeed: extreme(
        measure(records, (day) => day.windSpeedMax),
        1,
      ),
      maxGust: extreme(
        measure(records, (day) => day.windGustsMax),
        1,
      ),
    },
    conditions: conditions(records),
    provisionalDays: records.filter(({ provisional }) => provisional).length,
  };
}

export function formatHistoricalTemperatureStats(
  temperature: TemperatureStats,
  unit: TemperatureUnit,
): TemperatureStats {
  const convert = (entry: DatedValue | null) =>
    entry && {
      ...entry,
      value: convertTemperature(entry.value, unit),
    };
  return {
    min: convert(temperature.min),
    max: convert(temperature.max),
    mean: convertTemperature(temperature.mean, unit),
    meanMax: convertTemperature(temperature.meanMax, unit),
    meanMin: convertTemperature(temperature.meanMin, unit),
  };
}
