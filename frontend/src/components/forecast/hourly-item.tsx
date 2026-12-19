import { Droplet } from 'lucide-react';

import { WeatherIcon } from '@/components/weather/weather-icon';
import { formatHourLabel, formatShortDate, getWeekdayName } from '@/lib/local-time';
import { cn } from '@/lib/utils';
import { formatPercent, formatTemp } from '@/lib/format-weather';
import type { HourlyForecastItem, WeatherUnits } from '@/types/weather';

import { hourlyItemClass } from './forecast-layout';

export function HourlyItem({
  hour,
  unit,
  now,
  midnight,
}: {
  hour: HourlyForecastItem;
  unit: WeatherUnits['temperature'];
  now: boolean;
  midnight: boolean;
}) {
  const label = now ? 'Now' : formatHourLabel(hour.time);
  const date = hour.time.slice(0, 10);
  const divider = midnight ? `${getWeekdayName(date).slice(0, 3)} ${formatShortDate(date)}` : null;
  const spokenTemp =
    hour.temperature === null
      ? 'temperature unavailable'
      : formatTemp(hour.temperature, { unitSymbol: unit, withUnit: true });
  const spokenRain =
    hour.precipitationProbability === null
      ? 'rain chance unavailable'
      : `${hour.precipitationProbability} percent chance of rain`;

  return (
    <li
      aria-label={[divider, label, spokenTemp, hour.condition.label, spokenRain]
        .filter(Boolean)
        .join(', ')}
      data-night={hour.isDay === false || undefined}
      data-hour={hour.time}
      className={cn(
        hourlyItemClass,
        hour.isDay === false ? 'bg-secondary/70' : 'bg-card',
        midnight && 'border-l-2 border-l-brand-text/40',
        now && 'border-brand-text/35 bg-accent/45',
      )}
    >
      <span
        className="block h-3 max-w-full truncate text-[0.625rem] leading-3 text-content-muted"
        data-midnight={divider || undefined}
      >
        {divider}
      </span>
      <time
        dateTime={hour.time}
        className={cn(
          'text-xs leading-4 font-medium',
          now ? 'text-brand-text' : 'text-content-muted',
        )}
      >
        {label}
      </time>
      <WeatherIcon
        condition={hour.condition}
        size="md"
        decorative
        className="my-1 text-brand-text"
      />
      <span className="text-base leading-5 font-semibold tabular-nums">
        {formatTemp(hour.temperature, { unitSymbol: unit, withUnit: true })}
      </span>
      <span className="my-1 flex items-center gap-1 text-xs leading-4 text-content-muted tabular-nums">
        <Droplet aria-hidden="true" className="size-3 shrink-0 text-weather-rain" />
        {formatPercent(hour.precipitationProbability)}
      </span>
      <span aria-hidden="true" className="mt-auto block h-1 w-full rounded-full bg-muted">
        {hour.precipitationProbability !== null && (
          <span
            className="block h-full rounded-full bg-weather-rain/65"
            style={{ width: `${hour.precipitationProbability}%` }}
          />
        )}
      </span>
    </li>
  );
}
