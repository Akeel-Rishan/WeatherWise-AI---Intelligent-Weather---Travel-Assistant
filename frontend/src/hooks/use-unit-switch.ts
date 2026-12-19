'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { showUnitSwitchFailure } from '@/components/feedback/unit-switch-toast';
import { normalizeError } from '@/lib/errors';
import { mayRefetchWeather } from '@/lib/query-client';
import { useSettingsStore } from '@/stores/settings-store';
import type { Location } from '@/types/location';

import { hourlyForecastOptions } from './use-hourly-for-date';
import { weatherOverviewOptions } from './use-weather-overview';

export function useUnitSwitch(location: Location | null, hasWeather: boolean, date: string | null) {
  const client = useQueryClient();
  const requested = useSettingsStore((state) => state.requestedUnit);

  useEffect(() => {
    if (!requested) return;
    const previous = useSettingsStore.getState().temperatureUnit;
    if (!location || !hasWeather) {
      useSettingsStore.getState().setTemperatureUnit(requested);
      return;
    }
    let active = true;
    const switchUnit = async () => {
      try {
        const overviewOptions = weatherOverviewOptions(location, requested);
        const hourlyOptions = date ? hourlyForecastOptions(location, date, requested) : undefined;
        const overviewError = client.getQueryState(overviewOptions.queryKey)?.error;
        const hourlyError = hourlyOptions && client.getQueryState(hourlyOptions.queryKey)?.error;
        if (!mayRefetchWeather(overviewError)) throw overviewError;
        if (!mayRefetchWeather(hourlyError)) throw hourlyError;
        const nextOverview = client.fetchQuery(overviewOptions);
        const nextHourly = hourlyOptions && client.fetchQuery(hourlyOptions);
        await Promise.all([nextOverview, nextHourly]);
        if (active && useSettingsStore.getState().requestedUnit === requested) {
          useSettingsStore.getState().setTemperatureUnit(requested);
        }
      } catch (error) {
        if (!active || useSettingsStore.getState().requestedUnit !== requested) return;
        const view = normalizeError(error);
        useSettingsStore.getState().requestUnit(null);
        if (view.kind !== 'ignore')
          showUnitSwitchFailure(
            requested,
            previous,
            () => {
              useSettingsStore.getState().requestUnit(requested);
            },
            view,
          );
      }
    };
    void switchUnit();
    return () => {
      active = false;
    };
  }, [client, date, hasWeather, location, requested]);

  return Boolean(requested);
}
