'use client';
import { skipToken, useQuery } from '@tanstack/react-query';
import { useNow } from '@/hooks/use-now';
import { isWeatherForLocation } from '@/hooks/use-weather-overview';
import { getAiSummary } from '@/lib/api/summary';
import { roundCoordinate } from '@/lib/format-location';
import { getNowInTimezone } from '@/lib/local-time';
import { aiKeys } from '@/lib/query-keys';
import { getSummaryPeriod } from '@/lib/summary/period';
import { useTemperatureUnit } from '@/stores/settings-store';
import { ApiError } from '@/types/api';
import type { Location } from '@/types/location';
import type { WeatherOverview } from '@/types/weather';

export function useAiSummary(
  location: Pick<Location, 'latitude' | 'longitude'> | null,
  overview: WeatherOverview | undefined,
  ready: boolean,
  online: boolean,
) {
  const now = useNow();
  const unit = useTemperatureUnit();
  const lat = location && roundCoordinate(location.latitude, 2);
  const lon = location && roundCoordinate(location.longitude, 2);
  const local = overview ? getNowInTimezone(overview.location.timezone, now).dateIso : null;
  const period = local ? getSummaryPeriod(local) : null;
  const key = aiKeys.summary(lat, lon, unit, period, local?.slice(0, 10) ?? null);
  const enabled = Boolean(
    location &&
    overview &&
    ready &&
    online &&
    isWeatherForLocation(overview, location) &&
    overview.meta.units.temperature === (unit === 'celsius' ? '°C' : '°F'),
  );
  const query = useQuery({
    queryKey: key,
    queryFn:
      enabled && location
        ? async ({ signal }) => {
            const summary = await getAiSummary(
              { lat: location.latitude, lon: location.longitude, unit },
              { signal },
            );
            if (
              summary.basis.unit !== unit ||
              summary.basis.units.temperature !== (unit === 'celsius' ? '°C' : '°F')
            )
              throw new ApiError({
                code: 'INVALID_RESPONSE',
                message: 'Unexpected response from server',
              });
            return summary;
          }
        : skipToken,
    enabled,
    staleTime: 30 * 60_000,
    refetchOnWindowFocus: false,
    retry: (failureCount, error) =>
      failureCount < 1 &&
      error instanceof ApiError &&
      (error.code === 'NETWORK_ERROR' || (error.status !== undefined && error.status >= 500)),
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey.slice(0, 5).every((part, index) => part === key[index])
        ? previous
        : undefined,
  });
  return { query, enabled };
}
