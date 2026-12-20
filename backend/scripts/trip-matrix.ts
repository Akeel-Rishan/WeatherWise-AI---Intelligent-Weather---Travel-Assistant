import 'dotenv/config';
import { createTripService } from '../src/modules/travel/plan.service.js';
import { tripBody } from '../src/modules/travel/trip.schemas.js';
import { syntheticForecast, tripInstant, tripScenarios } from './trip-fixtures.js';

const profiles = [
  'hiking_trip',
  'beach_holiday',
  'business_travel',
  'road_trip',
  'family_vacation',
  'family_with_children',
] as const;
console.log(
  '| Scenario | Trip type | Morning / afternoon / evening | First suggestion | Essentials | Recommended |',
);
console.log('| --- | --- | --- | --- | --- | --- |');
for (const scenario of tripScenarios) {
  const weather = syntheticForecast(scenario);
  const service = createTripService({ weather: async () => weather, clock: () => tripInstant });
  for (const profile of profiles) {
    const children = profile === 'family_with_children';
    const plan = await service.getTripPlan(
      tripBody.parse({
        destination: { name: 'Matrix fixture', latitude: 6.9271, longitude: 79.8612 },
        tripType: children ? 'family_vacation' : profile,
        preferences: children ? ['with_children'] : [],
        startDate: '2026-12-20',
        days: 3,
      }),
    );
    const modes = plan.days
      .map((day) =>
        Object.values(day.slots)
          .map((slot) => slot.mode)
          .join(' / '),
      )
      .join('; ');
    const suggestions = Object.values(plan.days[0].slots)
      .flatMap((slot) => slot.suggestions)
      .slice(0, 2)
      .map((item) => item.text)
      .join('; ');
    const items = plan.packing.groups.flatMap((group) => group.items);
    const labels = (priority: 'essential' | 'recommended') =>
      plan.packing.counts[priority] +
      ' · ' +
      items
        .filter((item) => item.priority === priority)
        .map((item) => item.label)
        .join(', ');
    console.log(
      '| ' +
        [scenario, profile, modes, suggestions, labels('essential'), labels('recommended')].join(
          ' | ',
        ) +
        ' |',
    );
  }
}
