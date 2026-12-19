'use client';

import { queryOptions, skipToken, useQuery } from '@tanstack/react-query';

import { getHourlyForDate } from '@/lib/api/weather';
import { roundCoordinate } from '@/lib/format-location';
import { weatherKeys } from '@/lib/query-keys';
import { useTemperatureUnit, type TemperatureUnit } from '@/stores/settings-store';
import type { Location } from '@/types/location';

import { isWeatherForLocation } from './use-weather-overview';

type Point = Pick<Location, 'id' | 'latitude' | 'longitude'>;

export function hourlyForecastOptions(
  location: Point | null,
  date: string | null,
  unit: TemperatureUnit,
) {
  const lat2 = location && roundCoordinate(location.latitude, 2);
  const lon2 = location && roundCoordinate(location.longitude, 2);
  return queryOptions({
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
  });
}

export function useHourlyForDate(location: Point | null, date: string | null) {
  const unit = useTemperatureUnit();
  return useQuery(hourlyForecastOptions(location, date, unit));
}
