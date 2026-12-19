'use client';

import { skipToken, useQuery, useQueryClient } from '@tanstack/react-query';

import { useHydrated } from '@/hooks/use-hydrated';
import { getHistoricalWeather } from '@/lib/api/historical';
import { roundCoordinate } from '@/lib/format-location';
import { addDaysToDateString } from '@/lib/local-time';
import { getMaxEndDate } from '@/lib/historical/limits';
import type { ExplorerSearch } from '@/lib/historical/search-params';
import { historicalKeys } from '@/lib/query-keys';
import { useSettingsStore, useTemperatureUnit } from '@/stores/settings-store';
import type { HistoricalWeatherResult } from '@/types/historical';

export function useHistoricalWeather(submitted: ExplorerSearch | null) {
  const unit = useTemperatureUnit();
  const hydrated = useHydrated(useSettingsStore.persist);
  const client = useQueryClient();
  const lat = submitted ? roundCoordinate(submitted.location.latitude) : null;
  const lon = submitted ? roundCoordinate(submitted.location.longitude) : null;
  const startDate = submitted?.startDate ?? '';
  const endDate = submitted?.endDate ?? '';
  const { maxEndDate } = getMaxEndDate(submitted?.location ?? null);
  const staleTime = endDate <= addDaysToDateString(maxEndDate, -7) ? 30 * 60_000 : 10 * 60_000;
  const key = historicalKeys.result(lat, lon, startDate, endDate, unit);
  const result = useQuery({
    queryKey: key,
    queryFn:
      hydrated && lat !== null && lon !== null
        ? ({ signal }) => getHistoricalWeather({ lat, lon, startDate, endDate, unit }, { signal })
        : skipToken,
    staleTime,
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey.slice(0, -1).every((part, index) => part === key[index])
        ? previous
        : undefined,
  });
  const otherUnit = unit === 'celsius' ? 'fahrenheit' : 'celsius';
  const previous =
    submitted && result.isError && !result.data
      ? client.getQueryData<HistoricalWeatherResult>(
          historicalKeys.result(lat, lon, startDate, endDate, otherUnit),
        )
      : undefined;
  return {
    ...result,
    data: result.data ?? previous,
    mismatchedUnit: Boolean(previous),
    hydrated,
    unit,
  };
}
