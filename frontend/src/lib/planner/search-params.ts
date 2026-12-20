import { z } from 'zod';
import { formatCoordinates, roundCoordinate } from '@/lib/format-location';
import type { Location } from '@/types/location';

export type PlannerState = {
  location: Location | null;
  activity?: string;
  date?: string;
  durationHours?: number;
};
const name = z.string().trim().min(1).max(120);
const point = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lon: z.coerce.number().min(-180).max(180),
});
const day = z.iso.date();
const activity = z
  .string()
  .regex(/^[a-z]+$/)
  .max(40);
const duration = z.coerce.number().int().min(1).max(6);
const timeZone = z
  .string()
  .max(80)
  .refine((value) => {
    try {
      new Intl.DateTimeFormat('en', { timeZone: value });
      return true;
    } catch {
      return false;
    }
  });
export function parsePlannerParams(params: Pick<URLSearchParams, 'get'>): PlannerState {
  const result = point.safeParse({
    lat: params.get('lat')?.trim() || undefined,
    lon: params.get('lon')?.trim() || undefined,
  });
  let location: Location | null = null;
  if (result.success) {
    const latitude = roundCoordinate(result.data.lat),
      longitude = roundCoordinate(result.data.lon);
    const city = name.safeParse(params.get('name')).data ?? formatCoordinates(latitude, longitude);
    const admin1 = name.safeParse(params.get('admin1')).data ?? null;
    const country = name.safeParse(params.get('country')).data ?? null;
    location = {
      id: 'coord:' + latitude + ',' + longitude,
      name: city,
      admin1,
      country,
      admin2: null,
      countryCode: null,
      latitude,
      longitude,
      timezone: timeZone.safeParse(params.get('tz')).data ?? null,
      population: null,
      elevation: null,
      displayName: [city, admin1, country].filter(Boolean).join(', '),
      source: 'coordinates',
    };
  }
  return {
    location,
    activity: activity.safeParse(params.get('activity')).data,
    date: day.safeParse(params.get('date')).data,
    durationHours: duration.safeParse(params.get('dur')).data,
  };
}
export function buildPlannerParams({ location, activity, date, durationHours }: PlannerState) {
  const params = new URLSearchParams();
  if (activity) params.set('activity', activity);
  if (location) {
    params.set('lat', String(roundCoordinate(location.latitude)));
    params.set('lon', String(roundCoordinate(location.longitude)));
    params.set('name', location.name);
    if (location.admin1) params.set('admin1', location.admin1);
    if (location.country) params.set('country', location.country);
    if (location.timezone) params.set('tz', location.timezone);
  }
  if (date) params.set('date', date);
  if (durationHours) params.set('dur', String(durationHours));
  return params;
}
