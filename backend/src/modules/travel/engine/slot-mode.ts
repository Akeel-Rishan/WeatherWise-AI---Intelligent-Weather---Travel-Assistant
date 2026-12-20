import { limits } from '../config/slots.js';
import type { Preference, TripType } from '../config/trip-types.js';
import type { TripSlot } from '../trip.types.js';

export function classifySlot(
  score: number | null,
  m: TripSlot['metrics'],
  preferences: Preference[],
  type: TripType,
) {
  const kids = preferences.includes('with_children');
  const {
    rainChanceMax: chance,
    rainMm: rain,
    gustMax: gust,
    feelsLikeMax: heat,
    feelsLikeMin: cold,
    visibilityMin: vis,
  } = m;
  const atLeast = (value: number | null, limit: number) => value !== null && value >= limit;
  const forced = [
    [m.thunderstorm, 'Thunderstorms in the forecast'],
    [
      atLeast(rain, limits.rain) ||
        (atLeast(chance, limits.mixedChance) && atLeast(rain, limits.mixedRain)),
      'Heavy rain in this slot',
    ],
    [atLeast(gust, limits.gust), 'Strong wind gusts'],
    [
      atLeast(heat, limits.heat) || (cold !== null && cold <= limits.cold),
      'Extreme feels-like temperatures',
    ],
    [vis !== null && vis < limits.visibility, 'Very low visibility'],
    [
      preferences.includes('avoid_rain') && atLeast(chance, limits.rainIndoor),
      'High rain chance for your preference',
    ],
    [
      preferences.includes('avoid_heat') && atLeast(heat, limits.heatIndoor),
      'High heat for your preference',
    ],
    [
      kids && (atLeast(heat, limits.childrenHeat) || atLeast(gust, limits.childrenGust)),
      'Heat or wind calls for an indoor option with children',
    ],
  ] as const;
  const reason = forced.find(([applies]) => applies)?.[1];
  if (reason) return { mode: 'indoor' as const, reason };
  if (score === null)
    return { mode: 'indoor' as const, reason: 'Not enough data for an outdoor window' };
  if (score < (kids ? limits.childrenFlexible : limits.flexible))
    return { mode: 'indoor' as const, reason: null };
  const capped =
    type === 'business_travel' ||
    (preferences.includes('avoid_rain') && atLeast(chance, limits.rainFlex)) ||
    (preferences.includes('avoid_heat') && atLeast(heat, limits.heatFlex));
  return {
    mode:
      !capped && score >= (kids ? limits.childrenOutdoor : limits.outdoor)
        ? ('outdoor' as const)
        : ('flexible' as const),
    reason: null,
  };
}
