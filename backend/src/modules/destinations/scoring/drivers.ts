import { factorNames } from '../../activities/profile.schema.js';
import type { Factor } from '../../activities/activity.types.js';
import type { WeatherUnits } from '../../weather/weather.types.js';
import type { Destination } from '../compare.types.js';

export function factorDrivers(a: Destination, b: Destination, weights: Record<Factor, number>) {
  return factorNames
    .flatMap((factor) => {
      const own = a.factorScores[factor],
        other = b.factorScores[factor];
      const delta = own === null || other === null ? 0 : weights[factor] * (own - other);
      return delta >= 3 ? [{ factor, delta }] : [];
    })
    .sort((a, b) => b.delta - a.delta);
}
const readings = {
  rain: (d: Destination) => d.metrics.rainChance.peak,
  temperature: (d: Destination) => d.metrics.temperature.avg,
  wind: (d: Destination) => d.metrics.wind.avg,
  uv: (d: Destination) => d.metrics.uv.max,
  humidity: (d: Destination) => d.metrics.humidity.avg,
  visibility: (d: Destination) => d.metrics.visibility.min,
};
export function describeDriver(
  factor: Factor,
  a: Destination,
  b: Destination,
  units: WeatherUnits,
  tradeoff = false,
) {
  const own = readings[factor](a),
    other = readings[factor](b);
  if (own === null || other === null) return null;
  const pairs: Record<Factor, { suffix: string; label: string; prefix?: string; tail?: string }> = {
    rain: {
      suffix: '%',
      label: own < other ? 'Lower rain chance' : 'Rain chance',
      prefix: 'peak ',
    },
    temperature: {
      suffix: units.temperature,
      label: 'More comfortable feels-like conditions',
      tail: ' average air temperature',
    },
    wind: {
      suffix: ' ' + units.wind,
      label: own < other ? 'Lighter winds' : 'Wind',
      tail: ' on average',
    },
    uv: { suffix: '', label: own < other ? 'Lower UV' : 'UV index', prefix: 'max ' },
    humidity: { suffix: '%', label: own < other ? 'Less humid' : 'Humidity' },
    visibility: {
      suffix: ' km',
      label: own > other ? 'Better visibility' : 'Visibility',
      prefix: 'minimum ',
    },
  };
  const { suffix, label, prefix = '', tail = '' } = pairs[factor];
  const readingsText = prefix + own + suffix + ' vs ' + other + suffix + tail;
  if (tradeoff && factor === 'temperature')
    return own === other
      ? null
      : a.name +
          ' is ' +
          (own > other ? 'warmer' : 'cooler') +
          ' on average (' +
          own +
          suffix +
          ' vs ' +
          other +
          suffix +
          ').';
  return (tradeoff ? a.name + ' · ' : '') + label + ': ' + readingsText + ' in ' + b.name + '.';
}
export function pairReasons(
  a: Destination,
  b: Destination,
  weights: Record<Factor, number>,
  units: WeatherUnits,
) {
  return factorDrivers(a, b, weights)
    .flatMap(({ factor }) => describeDriver(factor, a, b, units) ?? [])
    .slice(0, 2);
}
