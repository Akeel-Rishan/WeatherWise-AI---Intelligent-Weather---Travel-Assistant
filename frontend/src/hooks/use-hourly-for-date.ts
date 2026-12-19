'use client';

import { skipToken, useQuery } from '@tanstack/react-query';

import { getHourlyForDate } from '@/lib/api/weather';
import { roundCoordinate } from '@/lib/format-location';
import { weatherKeys } from '@/lib/query-keys';
import { useTemperatureUnit } from '@/stores/settings-store';
import { ApiError } from '@/types/api';
import type { Location } from '@/types/location';

import { isWeatherForLocation } from './use-weather-overview';

type Point = Pick<Location, 'id' | 'latitude' | 'longitude'>;

export function useHourlyForDate(location: Point | null, date: string | null) {
  const unit = useTemperatureUnit();
  const lat2 = location && roundCoordinate(location.latitude, 2);
  const lon2 = location && roundCoordinate(location.longitude, 2);
  return useQuery({
    queryKey: weatherKeys.hourly(lat2, lon2, unit, date),
    queryFn:
      location && date
        ? ({ signal }) =>
            getHourlyForDate(
              { lat: location.latitude, lon: location.longitude, unit, date },
              { signal },
            )
        : skipToken,
    enabled: Boolean(location && date),
    staleTime: 5 * 60_000,
    networkMode: 'always',
    meta: { locationId: location?.id },
    placeholderData: (previous, previousQuery) => {
      if (
        previous &&
        location &&
        previousQuery?.meta?.locationId === location.id &&
        isWeatherForLocation(previous, location)
      )
        return previous;
    },
    retry: (failures, error) =>
      failures < 1 &&
      error instanceof ApiError &&
      (error.code === 'NETWORK_ERROR' || (error.status ?? 0) >= 500),
  });
}
