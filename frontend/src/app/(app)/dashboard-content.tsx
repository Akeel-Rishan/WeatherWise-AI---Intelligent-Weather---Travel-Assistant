'use client';

import { CircleAlert, LayoutDashboard, MapPin } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { toast } from 'sonner';

import { ForecastSection } from '@/components/forecast/forecast-section';
import { ForecastSkeleton } from '@/components/forecast/forecast-skeleton';
import { PageHeader } from '@/components/layout/page-header';
import { SystemStatus } from '@/components/layout/system-status';
import { GeolocateButton } from '@/components/location/geolocate-button';
import { LocationAttribution } from '@/components/location/location-attribution';
import { LocationSearch } from '@/components/location/location-search';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { HeroCard } from '@/components/weather/hero-card';
import { StatsGrid } from '@/components/weather/stats-grid';
import { WeatherErrorState } from '@/components/weather/weather-error-state';
import { WeatherSkeleton } from '@/components/weather/weather-skeleton';
import { popularLocations } from '@/config/popular-locations';
import { useHydrated } from '@/hooks/use-hydrated';
import { isWeatherForLocation, useWeatherOverview } from '@/hooks/use-weather-overview';
import { locationToastName } from '@/lib/format-location';
import { formatTemp, formatWeatherNumber } from '@/lib/format-weather';
import { useLocationStore, useSelectedLocation } from '@/stores/location-store';
import type { Location } from '@/types/location';

function EmptyLocation({ onSelect }: { onSelect: () => void }) {
  const selectLocation = useLocationStore((state) => state.selectLocation);
  function selectPreset(location: Location) {
    selectLocation(location);
    toast.success(`Location set to ${locationToastName(location)}`);
    onSelect();
  }

  return (
    <Card className="items-center gap-0 rounded-2xl px-4 py-8 text-center shadow-xs sm:px-8 sm:py-12">
      <span className="grid size-11 place-items-center rounded-xl border bg-accent text-accent-foreground">
        <MapPin aria-hidden="true" className="size-5" />
      </span>
      <h2 className="mt-4 text-xl font-semibold sm:text-2xl">
        Where do you want the forecast for?
      </h2>
      <p className="mt-2 text-sm leading-6 text-content-muted">
        No location permission needed. Just search for a place.
      </p>
      <div className="mt-5 w-full max-w-md text-left">
        <LocationSearch variant="inline" showGeolocate onSelect={onSelect} />
      </div>
      <GeolocateButton className="mt-3" onSelect={onSelect} />
      <div className="mt-6 w-full max-w-xl">
        <h3 className="mb-2 text-xs font-semibold text-content-muted">Popular destinations</h3>
        <div className="flex flex-wrap justify-center gap-2">
          {popularLocations.map((location) => (
            <Button
              key={location.id}
              type="button"
              variant="secondary"
              className="min-h-11 rounded-full px-4"
              onClick={() => selectPreset(location)}
            >
              {location.name}
            </Button>
          ))}
        </div>
      </div>
    </Card>
  );
}

export function DashboardContent() {
  const hydrated = useHydrated(useLocationStore.persist);
  const selected = useSelectedLocation();
  const heading = useRef<HTMLHeadingElement>(null);
  const focusSelection = useRef(false);
  const liveRegion = useRef<HTMLParagraphElement>(null);
  const announcedLocation = useRef<string | null>(null);
  const forecast = useWeatherOverview(hydrated ? selected : null);
  const weather =
    selected && forecast.data && isWeatherForLocation(forecast.data, selected)
      ? forecast.data
      : undefined;
  const formattedTemperature =
    weather && weather.current.temperature !== null
      ? formatTemp(weather.current.temperature, { unitSymbol: weather.meta.units.temperature })
      : null;
  const title =
    hydrated && selected
      ? [
          formattedTemperature ? selected.name + ', ' + formattedTemperature : selected.name,
          'WeatherWise AI',
        ].join(' · ')
      : null;

  useEffect(() => {
    if (weather && heading.current && focusSelection.current) {
      focusSelection.current = false;
      heading.current.focus();
    }
  }, [weather]);

  useEffect(() => {
    if (!title) return;
    const previous = document.title;
    document.title = title;
    return () => {
      if (document.title === title) document.title = previous;
    };
  }, [title]);

  useEffect(() => {
    if (!selected) {
      announcedLocation.current = null;
      if (liveRegion.current) liveRegion.current.textContent = '';
      return;
    }
    if (
      !weather ||
      forecast.isPlaceholderData ||
      announcedLocation.current === selected.id ||
      !liveRegion.current
    )
      return;
    announcedLocation.current = selected.id;
    const temperature = weather.current.temperature;
    const temperaturePart =
      temperature === null ? '' : formatWeatherNumber(temperature) + ' degrees, ';
    liveRegion.current.textContent =
      'Weather updated for ' +
      selected.name +
      ': ' +
      temperaturePart +
      weather.current.condition.label.toLowerCase() +
      '.';
  }, [weather, selected, forecast.isPlaceholderData]);

  function retry() {
    void forecast.refetch({ cancelRefetch: false });
  }

  async function refresh() {
    if (!weather || !selected || forecast.isFetching) return;
    const next = await forecast.refetch({ cancelRefetch: false });
    if (
      next.isSuccess &&
      next.data?.meta.fetchedAt === weather.meta.fetchedAt &&
      useLocationStore.getState().selectedLocation?.id === selected.id
    ) {
      toast.info('Already showing the latest data');
    }
  }

  return (
    <>
      <PageHeader
        title="Dashboard"
        description={
          hydrated && selected
            ? selected.name
            : 'Your starting point for weather and travel planning.'
        }
        icon={LayoutDashboard}
      />
      <p ref={liveRegion} aria-live="polite" aria-atomic="true" className="sr-only" />
      <div className="grid min-w-0 gap-4 sm:gap-6">
        {!hydrated ? (
          <WeatherSkeleton label="Loading selected location" />
        ) : !selected ? (
          <>
            <SystemStatus />
            <EmptyLocation
              onSelect={() => {
                focusSelection.current = true;
              }}
            />
          </>
        ) : weather ? (
          <>
            {forecast.isError && (
              <div
                role="status"
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-muted px-3 py-1 text-sm text-content-muted sm:px-4"
              >
                <span className="flex items-center gap-2">
                  <CircleAlert aria-hidden="true" className="size-4 shrink-0 text-weather-sunny" />
                  {"Couldn't refresh. Showing the last loaded data."}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-10"
                  onClick={retry}
                  disabled={forecast.isFetching}
                >
                  Retry
                </Button>
              </div>
            )}
            <HeroCard
              weather={weather}
              location={selected}
              headingRef={heading}
              isFetching={forecast.isFetching}
              isPlaceholderData={forecast.isPlaceholderData}
              onRefresh={() => void refresh()}
            />
            <div
              key={weather.meta.units.temperature}
              className="weather-reading weather-stats"
              data-updating={forecast.isPlaceholderData}
              aria-busy={forecast.isPlaceholderData}
            >
              <StatsGrid
                current={weather.current}
                units={weather.meta.units}
                timeZone={weather.location.timezone}
              />
            </div>
            <ForecastSection
              key={selected.id}
              location={selected}
              weather={weather}
              pending={forecast.isPlaceholderData}
            />
            <footer className="border-t pt-2 text-xs leading-5 text-content-muted">
              <SystemStatus compact />
              <p>
                Weather data by{' '}
                <a
                  href="https://open-meteo.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-10 items-center font-medium text-brand-text underline underline-offset-2"
                >
                  Open-Meteo.com
                </a>
              </p>
              {selected.source === 'nominatim' && <LocationAttribution />}
            </footer>
          </>
        ) : forecast.isError ? (
          <WeatherErrorState
            error={forecast.error}
            onRetry={retry}
            fetching={forecast.isFetching}
          />
        ) : (
          <>
            <WeatherSkeleton />
            <ForecastSkeleton />
          </>
        )}
      </div>
    </>
  );
}
