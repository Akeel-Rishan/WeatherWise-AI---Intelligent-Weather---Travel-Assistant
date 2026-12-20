import type { TripType } from './trip-types.js';
const outdoor = [
  'Scenic viewpoints and photo stops',
  'A garden or park visit',
  'A self-guided walking tour',
  'Local markets and street scenes',
  'A nature walk',
  'An open-air cultural stop',
];
const indoor = [
  'Museums and galleries',
  'A café or tea house stop',
  'Shopping and craft markets',
  'Cultural or heritage centres',
  'A cooking class or food tasting',
  'Indoor photography or journaling',
];
const eveningOutdoor = [
  'An evening stroll',
  'Street food or outdoor dining',
  'Sunset viewpoints',
  'An outdoor market browse',
  'A waterfront walk',
  'A short photo walk',
];
const eveningIndoor = [
  'Dinner at a restaurant',
  'Live music or a cultural show',
  'Relaxing at your accommodation',
  'A tea or dessert stop',
  'A craft workshop',
  'An indoor market visit',
];
type PoolKey = 'outdoor_day' | 'indoor_day' | 'evening_outdoor' | 'evening_indoor';
const base = {
  outdoor_day: outdoor,
  indoor_day: indoor,
  evening_outdoor: eveningOutdoor,
  evening_indoor: eveningIndoor,
};
export const suggestionPools: Record<TripType, Record<PoolKey, string[]>> = {
  sightseeing: base,
  family_vacation: {
    ...base,
    outdoor_day: ['A family park or playground break', ...outdoor],
    indoor_day: ['An indoor family activity', ...indoor],
  },
  solo_travelling: { ...base, outdoor_day: ['A neighbourhood photo walk', ...outdoor] },
  adventure_travel: {
    ...base,
    outdoor_day: ['A guided nature outing', ...outdoor],
    indoor_day: ['An indoor climbing session', ...indoor],
  },
  business_travel: {
    ...base,
    indoor_day: ['A flexible indoor work session', 'An indoor meeting break', ...indoor],
    evening_indoor: ['An indoor dinner meeting', ...eveningIndoor],
  },
  beach_holiday: {
    ...base,
    outdoor_day: ['A coastal walk', 'A beachside picnic', ...outdoor],
    indoor_day: ['An indoor food tasting', ...indoor],
  },
  hiking_trip: {
    ...base,
    outdoor_day: ['Short trails and viewpoints', ...outdoor],
    indoor_day: ['An indoor nature exhibit', ...indoor],
  },
  road_trip: {
    ...base,
    outdoor_day: ['Scenic roadside stops', ...outdoor],
    indoor_day: ['A sheltered meal or rest stop', ...indoor],
  },
};
