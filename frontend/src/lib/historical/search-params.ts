import { z } from 'zod';

import { roundCoordinate } from '@/lib/format-location';
import type { Location } from '@/types/location';

import { type RangeFields, validateRange } from './date-range';

export type ExplorerDraft = RangeFields & { location: Location | null };
export type ExplorerSearch = RangeFields & { location: Location };

const coordinates = (min: number, max: number) =>
  z
    .string()
    .trim()
    .regex(/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/u)
    .transform(Number)
    .pipe(z.number().min(min).max(max));
const nullableLabel = z.string().trim().max(120).nullable();
const timezone = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .refine((value) => {
    try {
      new Intl.DateTimeFormat('en', { timeZone: value });
      return true;
    } catch {
      return false;
    }
  })
  .nullable();

const locationQuery = z.object({
  lat: coordinates(-90, 90),
  lon: coordinates(-180, 180),
  name: z.string().trim().min(1).max(120),
  admin1: nullableLabel,
  country: nullableLabel,
  tz: timezone,
});

export function parseExplorerLocation(params: Pick<URLSearchParams, 'get'>): Location | null {
  const result = locationQuery.safeParse({
    lat: params.get('lat'),
    lon: params.get('lon'),
    name: params.get('name'),
    admin1: params.get('admin1'),
    country: params.get('country'),
    tz: params.get('tz'),
  });
  if (!result.success) return null;
  const { lat, lon, name, admin1, country, tz } = result.data;
  const latitude = roundCoordinate(lat);
  const longitude = roundCoordinate(lon);
  return {
    id: `history:${latitude},${longitude}`,
    name,
    admin1,
    country,
    latitude,
    longitude,
    timezone: tz,
    admin2: null,
    countryCode: null,
    elevation: null,
    population: null,
    source: 'coordinates',
    displayName: [name, admin1, country].filter(Boolean).join(', '),
  };
}

export function parseExplorerParams(params: Pick<URLSearchParams, 'get'>): ExplorerSearch | null {
  const location = parseExplorerLocation(params);
  const startDate = params.get('start') ?? '';
  const endDate = params.get('end') ?? '';
  if (!location || validateRange({ startDate, endDate, maxEndDate: '9999-12-31' }).length)
    return null;
  return { location, startDate, endDate };
}

export function buildExplorerParams({
  location,
  startDate,
  endDate,
}: {
  location: Location;
  startDate?: string;
  endDate?: string;
}) {
  const params = new URLSearchParams({
    lat: String(roundCoordinate(location.latitude)),
    lon: String(roundCoordinate(location.longitude)),
    name: location.name.trim().slice(0, 120),
  });
  if (location.admin1) params.set('admin1', location.admin1.trim().slice(0, 120));
  if (location.country) params.set('country', location.country.trim().slice(0, 120));
  if (location.timezone) params.set('tz', location.timezone);
  if (startDate) params.set('start', startDate);
  if (endDate) params.set('end', endDate);
  return params;
}
