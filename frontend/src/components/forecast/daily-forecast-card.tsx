import { Droplet, Sun } from 'lucide-react';
import { useId } from 'react';

import { WeatherIcon } from '@/components/weather/weather-icon';
import { formatPercent, formatPrecipitation, formatTemp } from '@/lib/format-weather';
import { getRangeBarPosition, type getWeekRange } from '@/lib/forecast-week';
import { formatShortDate, getRelativeDayLabel } from '@/lib/local-time';
import { cn } from '@/lib/utils';
import type { DailyForecastItem, WeatherUnits } from '@/types/weather';

import { dailyCardClass } from './forecast-layout';

export function DailyForecastCard({
  day,
  today,
  range,
  units,
  selected,
  onSelect,
}: {
  day: DailyForecastItem;
  today: string;
  range: ReturnType<typeof getWeekRange>;
  units: WeatherUnits;
  selected: boolean;
  onSelect: (date: string) => void;
}) {
  const description = useId();
  const label = getRelativeDayLabel(day.date, today);
  const high = formatTemp(day.temperatureMax, { unitSymbol: units.temperature, withUnit: true });
  const low = formatTemp(day.temperatureMin, { unitSymbol: units.temperature, withUnit: true });
  const rain = formatPercent(day.precipitationProbabilityMax);
  const precipitation = formatPrecipitation(day.precipitationSum, units.precipitation);
  const rangeBar = getRangeBarPosition(
    day.temperatureMin,
    day.temperatureMax,
    range.min,
    range.max,
  );
  const highUv = day.uvIndexMax !== null && day.uvIndexMax >= 6;
  const date = formatShortDate(day.date);
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-describedby={description}
      data-forecast-date={day.date}
      onClick={() => onSelect(day.date)}
      className={cn(
        dailyCardClass,
        'focus-visible:-outline-offset-2 motion-safe:transition-colors',
        selected
          ? 'border-brand-text/65 bg-accent/75 ring-1 ring-inset ring-brand-text/45'
          : 'bg-card hover:bg-secondary/65 active:bg-accent/55',
      )}
    >
      <span id={description} hidden>
        {`Rain chance ${rain === '—' ? 'unavailable' : rain}. High ${high}. Low ${low}.`}
      </span>
      <span className="block min-w-0">
        <span className="block truncate text-xs font-semibold sm:text-sm">{label}</span>
        <time dateTime={day.date} className="block text-xs text-content-muted">
          {date}
        </time>
      </span>
      <span className="flex min-w-0 flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-2">
        <WeatherIcon
          condition={day.condition}
          size="md"
          decorative
          className="size-5 text-brand-text sm:size-6"
        />
        <span
          title={day.condition.label}
          className="block truncate text-[0.675rem] leading-tight text-content-muted sm:text-xs"
        >
          {day.condition.label}
        </span>
      </span>
      <span className="block min-w-0">
        <span className="flex items-center gap-0.5 text-xs font-medium tabular-nums sm:gap-1">
          <Droplet aria-hidden="true" className="size-3 shrink-0 text-weather-rain" />
          {rain}
        </span>
        <span className="block truncate text-[0.625rem] text-content-muted tabular-nums sm:text-xs">
          {precipitation}
        </span>
      </span>
      <span className="grid min-w-0 gap-1 text-right sm:text-left">
        <span className="flex flex-wrap items-baseline justify-end gap-x-1 text-xs font-semibold tabular-nums sm:justify-between sm:text-sm">
          <span>{high}</span>
          <span className="text-content-muted">{low}</span>
        </span>
        <span aria-hidden="true" className="relative block h-1.5 rounded-full bg-muted">
          {rangeBar && (
            <span
              data-temperature-range
              className="absolute inset-y-0 rounded-full bg-linear-to-r from-weather-snow to-weather-sunny"
              style={{ left: `${rangeBar.leftPct}%`, width: `${rangeBar.widthPct}%` }}
            />
          )}
        </span>
        {highUv && (
          <span className="ml-auto inline-flex items-center gap-0.5 whitespace-nowrap rounded-full bg-weather-sunny/10 px-1 py-px text-[0.625rem] font-medium text-weather-sunny sm:ml-0 sm:w-fit sm:px-1.5">
            <Sun aria-hidden="true" className="size-2.5" />
            High UV
          </span>
        )}
      </span>
    </button>
  );
}
