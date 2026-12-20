import { z } from 'zod';
import { activityId } from '@/types/activities';
import type { ComparePlace } from '@/types/compare';
import {
  preferenceIds,
  tripTypeIds,
  type TripRequest,
  type TripPlan,
  type Preference,
  type TripType,
} from '@/types/trip';
import { buildCompareParams, parseCompareParams } from '@/lib/compare/search-params';

type Activity = z.infer<typeof activityId>;
export type TripState = {
  destination: ComparePlace | null;
  tripType: TripType;
  activities: Activity[];
  preferences: Preference[];
  startDate?: string;
  days: number;
  when?: string;
  includeTravelDays: boolean;
};
export const tripDefaults = {
  tripType: 'sightseeing',
  activities: [],
  preferences: [],
  days: 3,
  includeTravelDays: false,
} satisfies Omit<TripState, 'destination'>;
const whenPattern =
  /^(?:today|tomorrow|day_after_tomorrow|this_weekend|next_weekend|next_[357]_days|monday|tuesday|wednesday|thursday|friday|saturday|sunday|\d{4}-\d{2}-\d{2}(?:\.\.\d{4}-\d{2}-\d{2})?)$/;
export function parseTripParams(params: URLSearchParams): TripState {
  const entries = (key: string) => [...new Set(params.get(key)?.split(',') ?? [])];
  const when = z.string().regex(whenPattern).safeParse(params.get('when')).data;
  return {
    destination: parseCompareParams(params).destinations[0] ?? null,
    tripType: z.enum(tripTypeIds).safeParse(params.get('type')).data ?? tripDefaults.tripType,
    activities: entries('act')
      .flatMap((entry) => activityId.safeParse(entry).data ?? [])
      .slice(0, 4),
    preferences: entries('pref').flatMap(
      (entry) => z.enum(preferenceIds).safeParse(entry).data ?? [],
    ),
    startDate: when ? undefined : z.iso.date().safeParse(params.get('start')).data,
    days:
      z.coerce.number().int().min(1).max(7).safeParse(params.get('days')).data ?? tripDefaults.days,
    when,
    includeTravelDays: params.get('travel') === '1',
  };
}
export function tripHref(state: TripState) {
  const params = new URLSearchParams();
  if (state.destination)
    params.set(
      'd',
      buildCompareParams({ destinations: [state.destination], activity: 'sightseeing' }).get('d') ??
        '',
    );
  else params.set('d', '');
  params.set('type', state.tripType);
  if (state.activities.length) params.set('act', state.activities.join(','));
  if (state.preferences.length) params.set('pref', state.preferences.join(','));
  if (state.when) params.set('when', state.when);
  else {
    if (state.startDate) params.set('start', state.startDate);
    if (state.days !== 3) params.set('days', String(state.days));
  }
  if (state.includeTravelDays) params.set('travel', '1');
  return '/travel-planner/trip?' + params;
}
export function tripLink(destination: ComparePlace, activity?: string, when?: string) {
  const id = activityId.safeParse(activity).data;
  return tripHref({ ...tripDefaults, destination, activities: id ? [id] : [], when });
}
const cell = (place: Pick<ComparePlace, 'latitude' | 'longitude'>) =>
  place.latitude.toFixed(4) + ':' + place.longitude.toFixed(4);
export function tripSignature(input: TripRequest) {
  return JSON.stringify([
    cell(input.destination),
    input.destination.name,
    input.destination.admin1,
    input.destination.country,
    input.destination.countryCode,
    input.when ?? input.startDate,
    input.days,
    input.tripType,
    [...(input.activities ?? [])].sort(),
    [...(input.preferences ?? [])].sort(),
    !!input.includeTravelDays,
    input.unit,
  ]);
}
export function packingSignature(plan: TripPlan) {
  const { trip, destination, rules } = plan;
  return JSON.stringify([
    cell(destination),
    trip.startDate,
    trip.endDate,
    trip.tripType.id,
    trip.activities.map(({ id }) => id).sort(),
    [...trip.preferences].sort(),
    trip.includeTravelDays,
    rules.tripRulesVersion,
  ]);
}
