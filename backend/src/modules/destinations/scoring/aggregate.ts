import { factorNames } from '../../activities/profile.schema.js';
import type { Factor } from '../../activities/activity.types.js';
import { convertTemperature, roundOne } from '../../weather/lib/units.js';
import type { TemperatureUnit } from '../../weather/weather.types.js';
import type {
  ComparisonMetrics,
  ComparisonHazards,
  DatedHour,
  ScoredDay,
} from '../compare.types.js';

function numbers(hours: DatedHour[], select: (hour: DatedHour) => number | null) {
  return hours.map(select).filter((n): n is number => n !== null);
}
function average(values: number[]) {
  return values.length ? values.reduce((sum, n) => sum + n, 0) / values.length : null;
}
const max = (values: number[]) => (values.length ? Math.max(...values) : null);
const min = (values: number[]) => (values.length ? Math.min(...values) : null);
const percent = (n: number | null) => (n === null ? null : Math.round(n));

export function aggregateDestination(
  input: DatedHour[],
  unit: TemperatureUnit,
): { metrics: ComparisonMetrics; factorScores: Record<Factor, number | null> } {
  const hours = input.filter((hour) => hour.eligible);
  const temps = numbers(hours, (hour) => hour.raw.temperature);
  const rain = numbers(hours, (hour) => hour.raw.precipitation);
  const wind = numbers(hours, (hour) => hour.raw.windSpeed);
  const peak = hours.reduce<{ value: number; date: string; time: string } | null>(
    (best, { raw, date, time }) => {
      const value = raw.precipitationProbability;
      return value !== null &&
        (!best ||
          value > best.value ||
          (value === best.value && date + time < best.date + best.time))
        ? { value, date, time }
        : best;
    },
    null,
  );
  return {
    metrics: {
      temperature: {
        avg: convertTemperature(average(temps), unit),
        min: convertTemperature(min(temps), unit),
        max: convertTemperature(max(temps), unit),
        feelsLikeAvg: convertTemperature(average(numbers(hours, (h) => h.raw.feelsLike)), unit),
      },
      rainChance: {
        peak: peak?.value ?? null,
        peakAt: peak ? { date: peak.date, time: peak.time } : null,
        avg: percent(average(numbers(hours, (h) => h.raw.precipitationProbability))),
      },
      rainMm: { total: rain.length ? roundOne(rain.reduce((a, b) => a + b, 0)) : null },
      humidity: { avg: percent(average(numbers(hours, (h) => h.raw.humidity))) },
      wind: { avg: roundOne(average(wind)), max: roundOne(max(wind)) },
      gust: { max: roundOne(max(numbers(hours, (h) => h.raw.windGusts))) },
      uv: { max: roundOne(max(numbers(hours, (h) => (h.daylight ? h.raw.uvIndex : null)))) },
      visibility: { min: roundOne(min(numbers(hours, (h) => h.raw.visibilityKm))) },
    },
    factorScores: Object.fromEntries(
      factorNames.map((factor) => [factor, average(numbers(hours, (h) => h.factors[factor]))]),
    ) as Record<Factor, number | null>,
  };
}
export const hazardKeys = [
  'thunderstorm',
  'heavyRain',
  'strongGusts',
  'highUv',
  'heat',
  'lowVisibility',
] as const;
export function aggregateHazards(days: ScoredDay[]): ComparisonHazards {
  return Object.fromEntries(
    hazardKeys.map((key) => [
      key,
      days.filter(({ summary }) => summary.hazards[key]).map(({ date }) => date),
    ]),
  ) as ComparisonHazards;
}
