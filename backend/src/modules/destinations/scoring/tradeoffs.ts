import type { Factor } from '../../activities/activity.types.js';
import type { WeatherUnits } from '../../weather/weather.types.js';
import type { Destination } from '../compare.types.js';
import { describeDriver, factorDrivers } from './drivers.js';

export function collectTradeoffs(
  leader: Destination,
  destinations: Destination[],
  weights: Record<Factor, number>,
  units: WeatherUnits,
) {
  return destinations.flatMap((destination) => {
    const text = factorDrivers(destination, leader, weights)
      .map(({ factor }) => describeDriver(factor, destination, leader, units, true))
      .find(Boolean);
    return text ? [{ index: destination.index, text }] : [];
  });
}
