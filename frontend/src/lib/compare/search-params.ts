import { z } from 'zod';
import { activityId } from '@/types/activities';
import { comparisonPlace, type ComparePlace } from '@/types/compare';
import { addDestination } from './presets';

export type CompareState = {
  destinations: ComparePlace[];
  activity: string;
  when?: string;
  startDate?: string;
  endDate?: string;
  durationHours?: number;
};
const whenSchema = z
  .string()
  .regex(
    /^(?:today|tomorrow|day_after_tomorrow|this_weekend|next_weekend|next_[357]_days|monday|tuesday|wednesday|thursday|friday|saturday|sunday|\d{4}-\d{2}-\d{2}(?:\.\.\d{4}-\d{2}-\d{2})?)$/,
  );
const date = z.iso.date();
const duration = z.coerce.number().int().min(1).max(6);
export function parseCompareParams(params: Pick<URLSearchParams, 'get' | 'getAll'>): CompareState {
  let destinations: ComparePlace[] = [];
  for (const entry of params.getAll('d')) {
    const parts = entry.split(',');
    if (parts.length !== 6 || !parts[0]?.trim() || !parts[1]?.trim()) continue;
    try {
      const place = comparisonPlace.safeParse({
        latitude: Number(parts[0]),
        longitude: Number(parts[1]),
        name: decodeURIComponent(parts[2]),
        admin1: decodeURIComponent(parts[3]) || undefined,
        country: decodeURIComponent(parts[4]) || undefined,
        countryCode: decodeURIComponent(parts[5]) || undefined,
      });
      if (place.success) destinations = addDestination(destinations, place.data).destinations;
    } catch {
      continue;
    }
  }
  const when = whenSchema.safeParse(params.get('when')).data;
  const startDate = date.safeParse(params.get('start')).data;
  const endDate = date.safeParse(params.get('end')).data;
  return {
    destinations,
    activity: activityId.safeParse(params.get('activity')).data ?? 'sightseeing',
    ...(when
      ? { when }
      : startDate || endDate || params.get('custom') === '1'
        ? { startDate, endDate }
        : { when: 'next_3_days' }),
    durationHours: duration.safeParse(params.get('dur') ?? undefined).data,
  };
}
export function buildCompareParams(state: CompareState) {
  const params = new URLSearchParams();
  params.set('activity', state.activity);
  if (state.when) params.set('when', state.when);
  else {
    params.set('custom', '1');
    if (state.startDate) params.set('start', state.startDate);
    if (state.endDate) params.set('end', state.endDate);
  }
  if (state.durationHours) params.set('dur', String(state.durationHours));
  for (const place of state.destinations) {
    params.append(
      'd',
      [
        place.latitude,
        place.longitude,
        ...[place.name, place.admin1, place.country, place.countryCode].map((part) =>
          encodeURIComponent(part ?? ''),
        ),
      ].join(','),
    );
  }
  return params;
}
export function comparisonHref(state: CompareState) {
  return '/travel-planner/compare?' + buildCompareParams(state);
}
