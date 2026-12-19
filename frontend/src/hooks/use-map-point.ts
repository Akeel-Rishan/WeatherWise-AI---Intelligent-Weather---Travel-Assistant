'use client';

import { skipToken, useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { reverseGeocode } from '@/lib/api/locations';
import type { MapPoint } from '@/lib/map/geo';
import { buildPointLocation } from '@/lib/map/point-location';
import { locationKeys } from '@/lib/query-keys';
import type { Location } from '@/types/location';

import { useWeatherOverview } from './use-weather-overview';

export function useMapPoint(point: MapPoint | null, knownLocation?: Location | null) {
  const lat = point?.lat ?? null;
  const lon = point?.lon ?? null;
  const weather = useWeatherOverview(point ? { latitude: point.lat, longitude: point.lon } : null);
  const reverse = useQuery({
    queryKey: locationKeys.reverse(lat, lon),
    queryFn:
      point && !knownLocation
        ? ({ signal }) => reverseGeocode(point.lat, point.lon, { signal })
        : skipToken,
    staleTime: 24 * 60 * 60_000,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: true,
  });
  const location = useMemo(
    () =>
      point
        ? buildPointLocation({
            ...point,
            reverse: knownLocation ?? reverse.data?.location,
            weather: weather.data?.location,
          })
        : null,
    [point, knownLocation, reverse.data, weather.data],
  );
  const status = !point ? 'idle' : weather.data ? 'ready' : weather.isError ? 'error' : 'loading';
  const refetch: () => Promise<unknown> = weather.refetch;
  return {
    point,
    location,
    status,
    weather: {
      data: weather.data,
      isLoading: weather.isLoading,
      isError: weather.isError,
      error: weather.error,
      refetch,
      isFetching: weather.isFetching,
      isPlaceholderData: weather.isPlaceholderData,
    },
    reverse: {
      isLoading: reverse.isLoading,
      isError: reverse.isError,
      isFetching: reverse.isFetching,
    },
  };
}

export type MapPointDetails = ReturnType<typeof useMapPoint>;
