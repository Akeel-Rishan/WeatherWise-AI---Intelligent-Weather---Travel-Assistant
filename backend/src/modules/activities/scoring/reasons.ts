import { convertTemperature, roundOne, unitsFor } from '../../weather/lib/units.js';
import type { TemperatureUnit } from '../../weather/weather.types.js';
import { scoringRules as r } from '../activity-profiles.js';
import type { Cap, Factor, HourScore, Metric, Reason } from '../activity.types.js';
import { factorNames, type ActivityProfile } from '../profile.schema.js';

export const factorLabels = {
  rain: 'Rain chance and amount',
  temperature: 'Feels-like temperature',
  wind: 'Wind',
  uv: 'UV index',
  humidity: 'Humidity',
  visibility: 'Visibility',
} satisfies Record<Factor, string>;

export function formatActivityHour(time: string) {
  const h = Number(time.slice(0, 2)) % 24;
  return (
    (h % 12 || 12) +
    (time.slice(3) === '00' ? '' : ':' + time.slice(3)) +
    ' ' +
    (h < 12 ? 'AM' : 'PM')
  );
}
export function formatActivityRange(start: string, end: string) {
  const a = formatActivityHour(start),
    b = formatActivityHour(end);
  return (a.slice(-2) === b.slice(-2) ? a.slice(0, -3) : a) + '–' + b;
}
function range(hours: HourScore[], read: (hour: HourScore) => number | null, min = false) {
  let result: { value: number; at: string } | null = null;
  for (const hour of hours) {
    const value = read(hour);
    if (value !== null && (!result || (min ? value < result.value : value > result.value)))
      result = { value, at: hour.time };
  }
  return result;
}
export function aggregateMetrics(hours: HourScore[], unit: TemperatureUnit): Metric {
  const max = (read: Parameters<typeof range>[1]) => range(hours, read)?.value ?? null;
  const rain = hours.flatMap((hour) =>
    hour.raw.precipitation === null ? [] : [hour.raw.precipitation],
  );
  return {
    feelsLikeMin: convertTemperature(range(hours, (hour) => hour.raw.feelsLike, true)?.value, unit),
    feelsLikeMax: convertTemperature(
      max((hour) => hour.raw.feelsLike),
      unit,
    ),
    rainChanceMax: max((hour) => hour.raw.precipitationProbability),
    rainMm: rain.length ? roundOne(rain.reduce((sum, value) => sum + value, 0)) : null,
    windMax: roundOne(max((hour) => hour.raw.windSpeed)),
    gustMax: roundOne(max((hour) => hour.raw.windGusts)),
    uvMax: roundOne(max((hour) => (hour.daylight ? hour.raw.uvIndex : null))),
    humidityMax: max((hour) => hour.raw.humidity),
    visibilityMin: roundOne(range(hours, (hour) => hour.raw.visibilityKm, true)?.value),
  };
}

export function buildReasons(
  hours: HourScore[],
  profile: ActivityProfile,
  unit: TemperatureUnit,
  max = 2,
): Reason[] {
  if (!hours.length) return [];
  const metrics = aggregateMetrics(hours, unit);
  const temp = (value: number | null) =>
    value === null ? '—' : value + unitsFor(unit).temperature;
  const peakRain = range(hours, (h) => h.raw.precipitationProbability);
  const peakHeat = range(hours, (h) => h.raw.feelsLike);
  const peakUv = range(hours, (h) => (h.daylight ? h.raw.uvIndex : null));
  const means = factorNames.flatMap((factor) => {
    const values = hours.flatMap((row) =>
      row.factors[factor] === null ? [] : [row.factors[factor]],
    );
    return values.length && profile.weights[factor] > 0
      ? [
          {
            factor,
            mean: values.reduce((a, b) => a + b, 0) / values.length,
            weight: profile.weights[factor],
          },
        ]
      : [];
  });
  function reason(factor: Factor, kind: 'limiting' | 'helping'): Reason | null {
    const helping = kind === 'helping';
    let value: number | null = null,
      at: string | undefined,
      text: string;
    switch (factor) {
      case 'rain':
        value = metrics.rainChanceMax;
        at = peakRain?.at;
        text = helping
          ? value === null
            ? 'Little rain in the forecast'
            : 'Low rain chance (max ' + value + '%)'
          : peakRain && (peakRain.value >= 40 || metrics.rainMm === null)
            ? 'Rain chance peaks at ' + value + '% around ' + formatActivityHour(peakRain.at)
            : 'Rain expected (' + metrics.rainMm + ' mm)';
        if (!helping && (!peakRain || peakRain.value < 40) && metrics.rainMm !== null)
          value = metrics.rainMm;
        break;
      case 'temperature':
        value = metrics.feelsLikeMax;
        at = peakHeat?.at;
        if (helping)
          text =
            'Comfortable temperatures (' + temp(metrics.feelsLikeMin) + '–' + temp(value) + ')';
        else if ((peakHeat?.value ?? -Infinity) > profile.temperature[2])
          text =
            'Feels hot (' + temp(value) + ')' + (at ? ' around ' + formatActivityHour(at) : '');
        else {
          value = metrics.feelsLikeMin;
          at = undefined;
          text = 'Feels cool (' + temp(value) + ')';
        }
        break;
      case 'wind':
        value = metrics.windMax;
        text =
          (helping ? 'Light winds (max ' : 'Winds up to ') + value + ' km/h' + (helping ? ')' : '');
        break;
      case 'uv':
        value = metrics.uvMax;
        at = peakUv?.at;
        text = 'UV reaches ' + value + (at ? ' around ' + formatActivityHour(at) : '');
        break;
      case 'humidity':
        value = metrics.humidityMax;
        text = 'Humid conditions (' + value + '%)';
        break;
      case 'visibility':
        value = metrics.visibilityMin;
        text = helping ? 'Good visibility' : 'Low visibility (' + value + ' km)';
        break;
    }
    if (value === null && factor !== 'rain') return null;
    return { kind, factor, text, ...(value === null ? {} : { value }), ...(at ? { at } : {}) };
  }
  const limiting = means
    .filter((item) => item.mean < r.limitingScore)
    .sort((a, b) => b.weight * (100 - b.mean) - a.weight * (100 - a.mean))
    .slice(0, max)
    .map((item) => reason(item.factor, 'limiting'));
  const helping = means
    .filter((item) => item.mean >= r.helpingScore && item.weight >= r.helpingWeight)
    .sort((a, b) => b.weight - a.weight)
    .slice(0, max)
    .map((item) => reason(item.factor, 'helping'));
  const capTexts: Record<Cap, string> = {
    thunderstorm: 'Thunderstorms in the forecast',
    heavy_rain: 'Heavy rain in the forecast',
    snow_or_ice: 'Snow or freezing rain in the forecast',
    strong_gusts: 'Strong gusts up to ' + metrics.gustMax + ' km/h',
    extreme_temperature: 'Extreme feels-like temperature',
    low_visibility: 'Very low visibility',
  };
  const info: Reason[] = [...new Set(hours.flatMap((hour) => hour.capsApplied))].map((cap) => ({
    kind: 'info',
    factor: 'hazard',
    text: capTexts[cap],
  }));
  if (profile.daylight === 'preferred' && hours.some((hour) => !hour.daylight))
    info.push({ kind: 'info', factor: 'daylight', text: 'After dark' });
  return [...limiting, ...helping, ...info].filter((item): item is Reason => item !== null);
}
