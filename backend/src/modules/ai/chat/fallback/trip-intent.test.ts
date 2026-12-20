import { expect, it } from 'vitest';
import { routeMessage } from './router.js';

const focus = { location: null, when: null, activity: null };
it.each([
  ['Plan a three-day weather-friendly trip to Ella.', 'sightseeing', 3, 'tomorrow'],
  ['Plan a trip to Ella', 'sightseeing', undefined, 'tomorrow'],
  ['Weekend in Kandy', 'sightseeing', undefined, 'this_weekend'],
  ['what should I pack for Nuwara Eliya', 'sightseeing', undefined, 'tomorrow'],
  ['7 days in Galle', 'sightseeing', 7, 'tomorrow'],
  ['a week in Ella', 'sightseeing', 7, 'tomorrow'],
  ['Beach holiday in Galle for 2 days from tomorrow', 'beach_holiday', 2, 'tomorrow'],
  ['Business trip to Colombo on Monday', 'business_travel', undefined, 'monday'],
  ['Work trip to Jaffna tomorrow', 'business_travel', undefined, 'tomorrow'],
  ['Road trip to Colombo tomorrow', 'road_trip', undefined, 'tomorrow'],
  ['Solo trip to Kandy', 'solo_travelling', undefined, 'tomorrow'],
  ['Family trip to Ella for four days', 'family_vacation', 4, 'tomorrow'],
  ['Hiking trip to Ella tomorrow', 'hiking_trip', undefined, 'tomorrow'],
  ['Adventure trip to Ella', 'adventure_travel', undefined, 'tomorrow'],
  [
    'Plan a trip to Ella from 2026-12-20 to 2026-12-22',
    'sightseeing',
    undefined,
    '2026-12-20..2026-12-22',
  ],
  ['Plan a trip to Ella today', 'sightseeing', undefined, 'today'],
  ['Plan a trip to Ella next weekend', 'sightseeing', undefined, 'next_weekend'],
  ['Trip itinerary for Galle on Sunday', 'sightseeing', undefined, 'sunday'],
  ['What should I bring to Kandy for a trip?', 'sightseeing', undefined, 'tomorrow'],
  ['10-day trip to Kandy', 'sightseeing', 10, 'tomorrow'],
] as const)('routes %s with the matching dates and duration', (text, tripType, days, when) => {
  expect(routeMessage(text, { focus })).toMatchObject({
    intent: 'trip',
    args: { tripType, days, when },
    unsupportedDays: days === 10,
  });
});
it('uses all multipart inputs, retains comparison priority and handles destination-only clarifiers', () => {
  expect(
    routeMessage(
      "I'm planning to visit Ella this weekend with my friends. Is it a good time to travel, what should I pack, and when should we go hiking?",
      { focus },
    ),
  ).toMatchObject({
    intent: 'trip',
    location: { kind: 'query', query: 'Ella' },
    args: { when: 'this_weekend', activities: ['hiking'] },
  });
  expect(routeMessage('Plan a trip', { focus })).toMatchObject({
    intent: 'trip',
    location: { kind: 'none' },
  });
  expect(routeMessage('Compare Ella and Kandy for a trip', { focus })).toMatchObject({
    intent: 'compare',
  });
  expect(routeMessage('Which museum should I visit in Kandy?', { focus })).toMatchObject({
    intent: 'trip',
    venue: true,
  });
});
