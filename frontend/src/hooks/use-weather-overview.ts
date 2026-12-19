'use client';

import { queryOptions, skipToken, useQuery } from '@tanstack/react-query';

import { getWeatherOverview } from '@/lib/api/weather';
import { roundCoordinate } from '@/lib/format-location';
import { mayRefetchWeather } from '@/lib/query-client';
import { weatherKeys } from '@/lib/query-keys';
import { useTemperatureUnit, type TemperatureUnit } from '@/stores/settings-store';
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

export function weatherOverviewOptions(location: Point | null, unit: TemperatureUnit) {
  const lat2 = location && roundCoordinate(location.latitude, 2);
  const lon2 = location && roundCoordinate(location.longitude, 2);
  const days = WEATHER_OVERVIEW_DAYS;
  const hours = WEATHER_OVERVIEW_HOURS;
  const key = weatherKeys.overview(lat2, lon2, unit, days, hours);

  return queryOptions({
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
    refetchInterval: (query) => (mayRefetchWeather(query.state.error) ? 10 * 60_000 : false),
    refetchIntervalInBackground: false,
    placeholderData: (previous) =>
      previous && location && isWeatherForLocation(previous, location) ? previous : undefined,
  });
}

export function useWeatherOverview(location: Point | null) {
  const unit = useTemperatureUnit();
  return useQuery(weatherOverviewOptions(location, unit));
}
