'use client';

import { useMemo, useState } from 'react';

import { useForecastSelection } from '@/hooks/use-forecast-selection';
import { useHourlyForDate } from '@/hooks/use-hourly-for-date';
import { isWeatherForLocation } from '@/hooks/use-weather-overview';
import { buildDailyChartRows, buildHourlyChartRows } from '@/lib/chart-data';
import { ApiError } from '@/types/api';
import type { Location } from '@/types/location';
import type { HourlyForecastItem, WeatherOverview } from '@/types/weather';

import type { ForecastRange } from './chart-presentation';
import { DailyForecastCards } from './daily-forecast-cards';
import { ForecastCharts } from './forecast-charts';
import { forecastHeadingId } from './forecast-layout';
import { getHourlyTitle, HourlyTimeline } from './hourly-timeline';

const emptyHours: HourlyForecastItem[] = [];

export function ForecastSection({
  location,
  weather,
  pending = false,
}: {
  location: Location;
  weather: WeatherOverview;
  pending?: boolean;
}) {
  const { selectedDate, select, clear } = useForecastSelection(location.id, weather.daily);
  const [range, setRange] = useState<ForecastRange>('hourly');
  const selectedDay = useHourlyForDate(location, selectedDate);
  const matchingDay =
    selectedDate &&
    selectedDay.data?.date === selectedDate &&
    isWeatherForLocation(selectedDay.data, location)
      ? selectedDay.data
      : undefined;
  const hours = selectedDate ? (matchingDay?.hourly ?? emptyHours) : weather.hourly;
  const hourlyLoading = Boolean(selectedDate && !matchingDay && !selectedDay.isError);
  const hourlyError = Boolean(selectedDate && !matchingDay && selectedDay.isError);
  const hourlyUnit = matchingDay?.meta.units.temperature ?? weather.meta.units.temperature;
  const updating = selectedDate ? Boolean(matchingDay && selectedDay.isPlaceholderData) : pending;
  const today =
    weather.daily.find((day) => day.isToday)?.date ?? weather.current.observedAt.slice(0, 10);
  const now = selectedDate ? undefined : weather.current.observedAt;
  const hourlyRows = useMemo(() => buildHourlyChartRows(hours, { nowLocalIso: now }), [hours, now]);
  const dailyRows = useMemo(() => buildDailyChartRows(weather.daily), [weather.daily]);
  const hourlyMeta = matchingDay?.meta ?? weather.meta;
  let error: string | undefined;
  if (hourlyError)
    error =
      selectedDay.error instanceof ApiError && selectedDay.error.status === 400
        ? selectedDay.error.message
        : 'Hourly details could not be loaded. You can retry or return to the next 24 hours.';

  function choose(date: string) {
    select(date);
    setRange('hourly');
  }
  function back() {
    clear();
    setRange('hourly');
  }

  return (
    <section aria-labelledby={forecastHeadingId} className="grid min-w-0 gap-3 sm:gap-4">
      <h2 id={forecastHeadingId} className="text-lg font-semibold">
        Forecast
      </h2>
      <HourlyTimeline
        hourly={hours}
        unit={hourlyUnit}
        date={selectedDate}
        timeZone={weather.location.timezone}
        pending={updating}
        loading={hourlyLoading}
        error={error}
        onClear={back}
        onRetry={() => void selectedDay.refetch({ cancelRefetch: false })}
      />
      <DailyForecastCards
        daily={weather.daily}
        today={today}
        unit={weather.meta.units.temperature}
        selectedDate={selectedDate}
        onSelect={choose}
      />
      <ForecastCharts
        hourly={hourlyRows}
        daily={dailyRows}
        units={range === 'daily' ? weather.meta.units : hourlyMeta.units}
        range={range}
        hourlyPeriod={getHourlyTitle(selectedDate)}
        hourlyLoading={hourlyLoading}
        hourlyError={hourlyError}
        hourlyStale={hourlyMeta.stale}
        dailyStale={weather.meta.stale}
        hourlyPending={updating}
        dailyPending={pending}
        onRangeChange={setRange}
      />
    </section>
  );
}
