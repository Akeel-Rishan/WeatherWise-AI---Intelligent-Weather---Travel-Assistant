'use client';

import { keepPreviousData, skipToken, useQuery, useQueryClient } from '@tanstack/react-query';

import { getWeatherOverview } from '@/lib/api/weather';
import { roundCoordinate } from '@/lib/format-location';
import { weatherKeys } from '@/lib/query-keys';
import { useTemperatureUnit } from '@/stores/settings-store';
import { ApiError } from '@/types/api';
import type { Location } from '@/types/location';
import type { WeatherOverview } from '@/types/weather';

export const WEATHER_OVERVIEW_DAYS = 5;
export const WEATHER_OVERVIEW_HOURS = 24;
type Point = Pick<Location, 'latitude' | 'longitude'>;

export function isWeatherForLocation(
  weather: Pick<WeatherOverview, 'location'>,
  point: Point,
): boolean {
  return (
    roundCoordinate(weather.location.requestedLatitude, 2) === roundCoordinate(point.latitude, 2) &&
    roundCoordinate(weather.location.requestedLongitude, 2) === roundCoordinate(point.longitude, 2)
  );
}

export function useWeatherOverview(location: Point | null) {
  const unit = useTemperatureUnit();
  const client = useQueryClient();
  const lat2 = location && roundCoordinate(location.latitude, 2);
  const lon2 = location && roundCoordinate(location.longitude, 2);
  const days = WEATHER_OVERVIEW_DAYS;
  const hours = WEATHER_OVERVIEW_HOURS;
  const key = weatherKeys.overview(lat2, lon2, unit, days, hours);

  const query = useQuery({
    queryKey: key,
    queryFn: location
      ? ({ signal }) =>
          getWeatherOverview(
            { lat: location.latitude, lon: location.longitude, unit, days, hours },
            { signal },
          )
      : skipToken,
    enabled: location !== null,
    staleTime: 5 * 60_000,
    refetchInterval: 10 * 60_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    placeholderData: keepPreviousData,
    networkMode: 'always',
    retry: (failures, error) =>
      failures < 2 &&
      error instanceof ApiError &&
      (error.code === 'NETWORK_ERROR' || (error.status ?? 0) >= 500),
  });
  // If a unit switch fails, the other unit's last successful reading still belongs to this cell.
  const otherUnitKey = weatherKeys.overview(
    lat2,
    lon2,
    unit === 'celsius' ? 'fahrenheit' : 'celsius',
    days,
    hours,
  );
  const previous =
    location && query.isError && !query.data
      ? client.getQueryState<WeatherOverview>(otherUnitKey)
      : undefined;
  return {
    data: query.data ?? previous?.data,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    isError: query.isError,
    error: query.error,
    isPlaceholderData: query.isPlaceholderData,
    refetch: query.refetch,
    dataUpdatedAt: previous?.dataUpdatedAt ?? query.dataUpdatedAt,
  };
}
