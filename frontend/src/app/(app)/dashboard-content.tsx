'use client';

import { ArrowRight, LayoutDashboard, MapPin } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';

import { ForecastSection } from '@/components/forecast/forecast-section';
import { ForecastSkeleton } from '@/components/forecast/forecast-skeleton';
import { PageHeader } from '@/components/layout/page-header';
import { MapPreviewCard } from '@/components/map/map-preview-card';
import { SystemStatus } from '@/components/layout/system-status';
import { GeolocateButton } from '@/components/location/geolocate-button';
import { LocationAttribution } from '@/components/location/location-attribution';
import { LocationSearch } from '@/components/location/location-search';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { AiSummarySection } from '@/components/weather/ai-summary-card';
import { HeroCard } from '@/components/weather/hero-card';
import { StatsGrid } from '@/components/weather/stats-grid';
import { WeatherSkeleton } from '@/components/weather/weather-skeleton';
import { popularLocations } from '@/config/popular-locations';
import { useDelayedLoading } from '@/hooks/use-delayed-loading';
import { useHydrated } from '@/hooks/use-hydrated';
import { useOnlineStatus } from '@/hooks/use-online-status';
import { useUnitSwitch } from '@/hooks/use-unit-switch';
import { isWeatherForLocation, useWeatherOverview } from '@/hooks/use-weather-overview';
import { isAborted, normalizeError } from '@/lib/errors';
import { focusLocationSearch } from '@/lib/focus-location-search';
import { locationToastName } from '@/lib/format-location';
import { formatTemp } from '@/lib/format-weather';
import { mayRefetchWeather } from '@/lib/query-client';
import { useLocationStore, useSelectedLocation } from '@/stores/location-store';
import { useSettingsStore } from '@/stores/settings-store';
import type { Location } from '@/types/location';

function EmptyLocation({ onSelect }: { onSelect: () => void }) {
  const selectLocation = useLocationStore((state) => state.selectLocation);
  function selectPreset(location: Location) {
    selectLocation(location);
    toast.success(`Location set to ${locationToastName(location)}`);
    onSelect();
  }

  return (
    <Card className="grid gap-0 rounded-2xl p-0 shadow-xs xl:grid-cols-2">
      <section className="flex min-w-0 flex-col justify-center px-4 py-6 sm:p-8">
        <h2 className="max-w-sm text-2xl leading-tight font-semibold text-balance sm:text-3xl">
          Where do you want the forecast for?
        </h2>
        <p className="mt-2 text-sm leading-6 text-pretty text-content-muted">
          Search by city, postal code, or coordinates.
        </p>
        <div className="mt-5 w-full max-w-md">
          <LocationSearch variant="inline" showGeolocate onSelect={onSelect} />
        </div>
        <GeolocateButton className="mt-3 self-start" onSelect={onSelect} />
      </section>
      <section className="min-w-0 rounded-b-2xl border-t bg-muted/60 px-4 py-5 sm:px-8 sm:py-6 xl:rounded-l-none xl:rounded-r-2xl xl:border-t-0 xl:border-l">
        <h3 className="mb-3 text-sm font-semibold">Popular destinations</h3>
        <ul className="grid gap-x-3 sm:grid-cols-2">
          {popularLocations.map((location) => (
            <li key={location.id} className="min-w-0 border-t">
              <Button
                type="button"
                variant="ghost"
                className="group h-auto min-h-11 w-full justify-start gap-2 rounded-md px-2 py-2 text-left whitespace-normal"
                onClick={() => selectPreset(location)}
              >
                <MapPin
                  aria-hidden="true"
                  className="shrink-0 text-content-muted"
                  strokeWidth={1.75}
                />
                <span className="min-w-0 flex-1 wrap-anywhere">{location.name}</span>
                <ArrowRight
                  aria-hidden="true"
                  className="shrink-0 text-content-muted group-hover:text-brand-text"
                  strokeWidth={1.75}
                />
              </Button>
            </li>
          ))}
        </ul>
      </section>
    </Card>
  );
}

export function DashboardContent() {
  const locationReady = useHydrated(useLocationStore.persist);
  const settingsReady = useHydrated(useSettingsStore.persist);
  const hydrated = locationReady && settingsReady;
  const selected = useSelectedLocation();
  const online = useOnlineStatus();
  const announce = useAnnounce();
  const heading = useRef<HTMLHeadingElement>(null);
  const focusSelection = useRef(false);
  const retryFocus = useRef<string | null>(null);
  const announcement = useRef('');
  const [hourlySelection, setHourlySelection] = useState<{
    location: string;
    date: string | null;
  } | null>(null);
  const [retryError, setRetryError] = useState<{ location: string; error: Error } | null>(null);
  const forecast = useWeatherOverview(hydrated ? selected : null);
  const weather =
    selected && forecast.data && isWeatherForLocation(forecast.data, selected)
      ? forecast.data
      : undefined;
  const unitPending = useUnitSwitch(
    hydrated ? selected : null,
    Boolean(weather),
    hourlySelection && hourlySelection.location === selected?.id ? hourlySelection.date : null,
  );
  const pending =
    unitPending || forecast.isPlaceholderData || Boolean(weather && forecast.isFetching);
  const error =
    forecast.error ??
    (retryError && retryError.location === selected?.id ? retryError.error : null);
  const failed = Boolean(error && !isAborted(error));
  const showSkeleton = useDelayedLoading(
    Boolean(hydrated && selected && !weather && online && !failed),
  );
  const formattedTemperature =
    weather && weather.current.temperature !== null
      ? formatTemp(weather.current.temperature, {
          unitSymbol: weather.meta.units.temperature,
          withUnit: true,
        })
      : null;
  const title =
    hydrated && selected
      ? [
          formattedTemperature ? selected.name + ', ' + formattedTemperature : selected.name,
          'WeatherWise AI',
        ].join(' · ')
      : null;

  useEffect(() => {
    if (
      weather &&
      !showSkeleton &&
      heading.current &&
      (focusSelection.current || (selected && retryFocus.current === selected.id))
    ) {
      focusSelection.current = false;
      retryFocus.current = null;
      heading.current.focus({ preventScroll: true });
    }
  }, [selected, showSkeleton, weather]);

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
      announcement.current = '';
      return;
    }
    if (!online || !hydrated || pending) return;
    if (showSkeleton) {
      const key = `${selected.id}:loading`;
      if (announcement.current !== key) {
        announcement.current = key;
        announce(`Loading weather for ${selected.name}.`);
      }
      return;
    }
    if (weather && forecast.isError) return; // The refresh banner announces this.
    const key = weather
      ? `${selected.id}:${weather.meta.units.temperature}`
      : failed
        ? `${selected.id}:error`
        : '';
    if (!key || announcement.current === key) return;
    announcement.current = key;
    if (weather) {
      const condition = weather.current.condition.label.toLowerCase();
      announce(
        `Weather updated for ${selected.name}: ${formattedTemperature ? formattedTemperature + ', ' : ''}${condition}.`,
      );
    } else {
      announce(`Weather for ${selected.name}. ${normalizeError(error).title}.`);
    }
  }, [
    announce,
    error,
    failed,
    forecast.isError,
    formattedTemperature,
    hydrated,
    online,
    pending,
    selected,
    showSkeleton,
    weather,
  ]);

  function retry(focus = false) {
    const held = focus && selected && error ? { location: selected.id, error } : null;
    if (held) {
      retryFocus.current = held.location;
      setRetryError(held);
    }
    void forecast.refetch({ cancelRefetch: false }).finally(() => {
      if (held) setRetryError((current) => (current === held ? null : current));
    });
  }

  async function refresh() {
    if (
      !weather ||
      !selected ||
      !online ||
      pending ||
      forecast.isFetching ||
      !mayRefetchWeather(error)
    )
      return;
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
          hydrated ? (selected?.name ?? 'Your starting point for weather and travel planning.') : ''
        }
        icon={LayoutDashboard}
      />
      <div className="grid min-w-0 gap-4 sm:gap-6">
        {!hydrated || (selected && (showSkeleton || (!weather && !failed && online))) ? (
          <div
            aria-busy="true"
            aria-label={
              selected ? `Loading weather for ${selected.name}` : 'Loading selected location'
            }
            className="grid min-w-0 gap-4 sm:gap-6"
          >
            <span className="sr-only">
              {selected ? `Loading weather for ${selected.name}` : 'Loading selected location'}
            </span>
            <div
              aria-hidden="true"
              className="contents"
              style={{ visibility: showSkeleton ? 'visible' : 'hidden' }}
            >
              <WeatherSkeleton showSummary={online} />
              <ForecastSkeleton />
            </div>
          </div>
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
            {online && failed && (
              <StaleDataBanner
                error={error}
                onRetry={() => retry()}
                isRetrying={forecast.isFetching}
              />
            )}
            <SectionErrorBoundary
              label="current weather"
              resetKey={selected.id}
              onReset={() => retry()}
            >
              <HeroCard
                weather={weather}
                location={selected}
                headingRef={heading}
                isFetching={forecast.isFetching || pending}
                isPlaceholderData={pending}
                hideSavedBadge={!online || failed}
                onRefresh={() => void refresh()}
              />
            </SectionErrorBoundary>
            <SectionErrorBoundary label="weather summary" resetKey={selected.id}>
              <AiSummarySection
                location={selected}
                overview={weather}
                ready={forecast.isSuccess && !forecast.isPlaceholderData && !unitPending}
                online={online}
              />
            </SectionErrorBoundary>
            <SectionErrorBoundary
              label="weather details"
              resetKey={selected.id}
              onReset={() => retry()}
            >
              <div
                key={weather.meta.units.temperature}
                className="weather-reading weather-stats"
                data-updating={pending}
                aria-busy={pending}
              >
                <StatsGrid
                  current={weather.current}
                  units={weather.meta.units}
                  timeZone={weather.location.timezone}
                />
              </div>
            </SectionErrorBoundary>
            <SectionErrorBoundary
              label="the forecast"
              resetKey={selected.id}
              onReset={() => retry()}
            >
              <ForecastSection
                key={selected.id}
                location={selected}
                weather={weather}
                pending={pending}
                onDayChange={setHourlySelection}
                onReload={() => retry()}
              />
            </SectionErrorBoundary>
            <MapPreviewCard location={selected} />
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
              <Link
                href="/about#data-sources"
                className="inline-flex min-h-10 items-center rounded-sm font-medium text-brand-text underline underline-offset-2 focus-visible:ring-2 focus-visible:ring-ring"
              >
                Data sources and credits
              </Link>
            </footer>
          </>
        ) : online ? (
          <ErrorState
            variant="card"
            error={error}
            onRetry={() => retry(true)}
            isRetrying={forecast.isFetching}
            secondaryAction={{ label: 'Choose another location', onClick: focusLocationSearch }}
          />
        ) : (
          <Card className="gap-2 p-5 sm:p-7">
            <h2 className="font-semibold">No saved forecast for {selected.name}</h2>
            <p className="text-sm text-content-muted">
              Weather will load when your connection returns.
            </p>
            <Button
              type="button"
              variant="outline"
              className="min-h-10 self-start"
              onClick={focusLocationSearch}
            >
              Choose another location
            </Button>
          </Card>
        )}
        {hydrated && selected && !weather && <MapPreviewCard location={selected} />}
      </div>
    </>
  );
}
import { ErrorState } from '@/components/feedback/error-state';
import { useAnnounce } from '@/components/feedback/live-region';
import { SectionErrorBoundary } from '@/components/feedback/section-error-boundary';
import { StaleDataBanner } from '@/components/feedback/stale-data-banner';
