import { suggestionPools } from '../config/suggestion-pools.js';
import type { TripFacts } from '../engine/trip-facts.js';
import type { TripPlan } from '../trip.types.js';
export function alternativesFor(facts: TripFacts): TripPlan['alternatives'] {
  const triggers = [
    [
      'rain',
      (facts.rainChanceMax ?? 0) >= 40 || (facts.rainMm ?? 0) >= 5,
      'Keep a sheltered option for rain.',
    ],
    [
      'heat',
      (facts.daytimeMax ?? 0) >= 33,
      'Move strenuous activity to cooler hours and choose an indoor option at peak heat.',
    ],
    ['cold', (facts.feelsLikeMin ?? 100) <= 12, 'Use an indoor option during the coolest hours.'],
    ['wind', (facts.gustMax ?? 0) >= 40, 'Choose sheltered activities when gusts pick up.'],
  ] as const;
  return triggers.flatMap(([trigger, enabled, text]) =>
    enabled
      ? [{ trigger, text, pool: suggestionPools[facts.tripType].indoor_day.slice(0, 3) }]
      : [],
  );
}
