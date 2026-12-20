import { env } from '../../../config/env.js';
import { searchLocations } from '../../locations/locations.service.js';
import type { clockInTimeZone } from '../../weather/lib/time.js';
import type { WeatherUnits } from '../../weather/weather.types.js';
import { resolutionNotes, resolveLocationRef } from '../lib/location-ref.js';
import type { LocationRef } from './schemas.js';
import type { ResolvedLocationSummary, ToolContext, ToolMeta, ToolSuccess } from './types.js';

export function resolveWeatherLocation(ref: LocationRef, ctx: ToolContext) {
  return resolveLocationRef(ref, ctx, searchLocations, env.AI_PREFERRED_COUNTRY_CODE);
}
export function weatherInput(place: ResolvedLocationSummary, ctx: ToolContext) {
  ctx.signal?.throwIfAborted();
  return { lat: place.latitude, lon: place.longitude, unit: ctx.unit };
}
type Resolved = Extract<Awaited<ReturnType<typeof resolveWeatherLocation>>, { status: 'resolved' }>;
export function weatherResult<T>(
  data: T,
  place: Resolved,
  clock: ReturnType<typeof clockInTimeZone>,
  service: Pick<ToolMeta, 'fetchedAt' | 'cached' | 'stale'>,
  units: WeatherUnits,
  moreNotes: string[] = [],
): ToolSuccess<T> {
  const notes = [...resolutionNotes(place), ...moreNotes];
  return {
    ok: true,
    data,
    meta: {
      sources: ['Open-Meteo'],
      fetchedAt: service.fetchedAt,
      cached: service.cached,
      stale: service.stale,
      timezone: clock.timezone,
      localDate: clock.localDate,
      localTime: clock.localTime,
      units,
      location: { ...place.location, timezone: clock.timezone },
    },
    ...(notes.length ? { notes } : {}),
  };
}
