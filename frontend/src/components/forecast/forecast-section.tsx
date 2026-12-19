'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';

import { useAnnounce } from '@/components/feedback/live-region';
import { SectionErrorBoundary } from '@/components/feedback/section-error-boundary';
import { useForecastSelection } from '@/hooks/use-forecast-selection';
import { useHourlyForDate } from '@/hooks/use-hourly-for-date';
import { isWeatherForLocation } from '@/hooks/use-weather-overview';
import { buildDailyChartRows, buildHourlyChartRows } from '@/lib/chart-data';
import { isAborted, normalizeError } from '@/lib/errors';
import { useOnlineStatus } from '@/hooks/use-online-status';
import { cn } from '@/lib/utils';
import type { Location } from '@/types/location';
import type { HourlyForecastItem, WeatherOverview } from '@/types/weather';

import type { ForecastRange } from './chart-presentation';
import { DailyForecastCards } from './daily-forecast-cards';
import { ForecastCharts } from './forecast-charts';
import { getHourlyTitle, HourlyTimeline } from './hourly-timeline';

const emptyHours: HourlyForecastItem[] = [];

export function ForecastSection({
  location,
  weather,
  pending = false,
  onDayChange,
  onReload,
}: {
  location: Location;
  weather: WeatherOverview;
  pending?: boolean;
  onDayChange?: (selection: { location: string; date: string | null }) => void;
  onReload?: () => void;
}) {
  const { selectedDate, select, clear } = useForecastSelection(location.id, weather.daily);
  const [range, setRange] = useState<ForecastRange>('hourly');
  const [retryingDay, setRetryingDay] = useState<{ date: string; error: Error } | null>(null);
  const headingId = useId();
  const section = useRef<HTMLElement>(null);
  const announce = useAnnounce();
  const online = useOnlineStatus();
  const selectedDay = useHourlyForDate(location, selectedDate);
  const matchingDay =
    selectedDate &&
    selectedDay.data?.date === selectedDate &&
    isWeatherForLocation(selectedDay.data, location)
      ? selectedDay.data
      : undefined;
  const hours = selectedDate ? (matchingDay?.hourly ?? emptyHours) : weather.hourly;
  const error =
    selectedDay.error ?? (retryingDay?.date === selectedDate ? retryingDay?.error : null);
  const failure = error && !isAborted(error) ? error : null;
  const hourlyError =
    selectedDate && !matchingDay && (failure || !online)
      ? normalizeError(failure, online)
      : undefined;
  const hourlyLoading = Boolean(selectedDate && !matchingDay && !hourlyError);
  const hourlyUnit = matchingDay?.meta.units.temperature ?? weather.meta.units.temperature;
  const updating = pending || Boolean(selectedDate && matchingDay && selectedDay.isPlaceholderData);
  const today =
    weather.daily.find((day) => day.isToday)?.date ?? weather.current.observedAt.slice(0, 10);
  const now = selectedDate ? undefined : weather.current.observedAt;
  const hourlyRows = useMemo(() => buildHourlyChartRows(hours, { nowLocalIso: now }), [hours, now]);
  const dailyRows = useMemo(() => buildDailyChartRows(weather.daily), [weather.daily]);
  const hourlyMeta = matchingDay?.meta ?? weather.meta;
  const hourlyTitle = getHourlyTitle(selectedDate);
  const errorTitle = hourlyError?.title;
  const hasDay = Boolean(matchingDay);

  useEffect(() => {
    onDayChange?.({ location: location.id, date: selectedDate });
  }, [location.id, onDayChange, selectedDate]);
  useEffect(() => {
    if (!selectedDate || !online) return;
    if (errorTitle) announce(`Hourly forecast. ${errorTitle}.`);
    else if (hasDay && !updating)
      announce(`Hourly forecast loaded for ${hourlyTitle.replace(' · hourly', '')}.`);
  }, [announce, errorTitle, hasDay, hourlyTitle, online, selectedDate, updating]);

  function choose(date: string) {
    select(date);
    setRange('hourly');
  }
  function back() {
    if (selectedDate) {
      section.current
        ?.querySelector<HTMLButtonElement>(`[data-forecast-date="${selectedDate}"]`)
        ?.focus({ preventScroll: true });
    }
    clear();
    setRange('hourly');
  }

  function retryDay() {
    const held = selectedDate && failure ? { date: selectedDate, error: failure } : null;
    if (held) setRetryingDay(held);
    void selectedDay.refetch({ cancelRefetch: false }).finally(() => {
      if (held) setRetryingDay((current) => (current === held ? null : current));
    });
  }

  return (
    <section ref={section} aria-labelledby={headingId} className="grid min-w-0 gap-3 sm:gap-4">
      <h2 id={headingId} className="text-lg font-semibold">
        Forecast
      </h2>
      <HourlyTimeline
        hourly={hours}
        unit={hourlyUnit}
        date={selectedDate}
        timeZone={weather.location.timezone}
        pending={updating}
        loading={hourlyLoading}
        error={hourlyError}
        retrying={selectedDay.isFetching && Boolean(hourlyError)}
        onClear={back}
        onRetry={retryDay}
      />
      <div
        className={cn('min-w-0', pending && 'opacity-65 motion-safe:transition-opacity')}
        aria-busy={pending}
      >
        <DailyForecastCards
          daily={weather.daily}
          today={today}
          units={weather.meta.units}
          selectedDate={selectedDate}
          onSelect={choose}
        />
      </div>
      <SectionErrorBoundary
        label="the forecast charts"
        resetKey={`${location.id}:${selectedDate ?? ''}`}
        onReset={() =>
          selectedDate ? void selectedDay.refetch({ cancelRefetch: false }) : onReload?.()
        }
      >
        <ForecastCharts
          hourly={hourlyRows}
          daily={dailyRows}
          units={range === 'daily' ? weather.meta.units : hourlyMeta.units}
          range={range}
          hourlyPeriod={hourlyTitle}
          hourlyLoading={hourlyLoading}
          hourlyError={Boolean(hourlyError)}
          hourlyStale={hourlyMeta.stale}
          dailyStale={weather.meta.stale}
          hourlyPending={updating}
          dailyPending={pending}
          onRangeChange={setRange}
        />
      </SectionErrorBoundary>
    </section>
  );
}
