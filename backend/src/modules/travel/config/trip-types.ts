import type { ActivityId } from '../../activities/activity-profiles.js';
export const tripTypeIds = [
  'family_vacation',
  'solo_travelling',
  'adventure_travel',
  'business_travel',
  'beach_holiday',
  'hiking_trip',
  'sightseeing',
  'road_trip',
] as const;
export const preferenceIds = [
  'avoid_rain',
  'avoid_heat',
  'early_riser',
  'with_children',
  'carry_light',
] as const;
export type TripType = (typeof tripTypeIds)[number];
export type Preference = (typeof preferenceIds)[number];
export const tripTypes: Record<
  TripType,
  { label: string; defaults: ActivityId[]; iconKey: string }
> = {
  family_vacation: {
    label: 'Family vacation',
    defaults: ['sightseeing', 'picnic'],
    iconKey: 'Users',
  },
  solo_travelling: {
    label: 'Solo travelling',
    defaults: ['sightseeing', 'photography'],
    iconKey: 'User',
  },
  adventure_travel: {
    label: 'Adventure travel',
    defaults: ['hiking', 'cycling'],
    iconKey: 'Compass',
  },
  business_travel: { label: 'Business travel', defaults: [], iconKey: 'BriefcaseBusiness' },
  beach_holiday: { label: 'Beach holiday', defaults: ['beach', 'sightseeing'], iconKey: 'Waves' },
  hiking_trip: { label: 'Hiking trip', defaults: ['hiking', 'photography'], iconKey: 'Mountain' },
  sightseeing: {
    label: 'Sightseeing',
    defaults: ['sightseeing', 'photography'],
    iconKey: 'Camera',
  },
  road_trip: { label: 'Road trip', defaults: ['sightseeing', 'photography'], iconKey: 'Car' },
};
export const TRIP_RULES_VERSION = '1.0.0';
