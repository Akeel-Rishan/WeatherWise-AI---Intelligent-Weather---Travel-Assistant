'use client';

import { Moon, Sun, Sunrise, Sunset } from 'lucide-react';
import { useId } from 'react';

import { useNow } from '@/hooks/use-now';
import { formatLocalTime, getNowInTimezone, localIsoToMinutesOfDay } from '@/lib/local-time';
import { formatDuration, getSunProgress } from '@/lib/sun';
import { cn } from '@/lib/utils';
import type { CurrentWeather } from '@/types/weather';

import { MetricTooltip } from './stat-card';
import { statFullRowClass, WeatherStatSurface } from './weather-layout';

type SunData = Pick<CurrentWeather, 'sunrise' | 'sunset' | 'daylightHours'> & { timeZone: string };

export function SunCard({ sunrise, sunset, daylightHours, timeZone }: SunData) {
  const now = useNow();
  const id = useId();
  const { dateIso } = getNowInTimezone(timeZone, now);
  const solar = getSunProgress(dateIso, sunrise, sunset);
  const rise = sunrise === null ? null : localIsoToMinutesOfDay(sunrise);
  const set = sunset === null ? null : localIsoToMinutesOfDay(sunset);
  const length =
    rise !== null && set !== null && set > rise
      ? set - rise
      : daylightHours === null
        ? null
        : daylightHours * 60;
  const caption =
    solar.minutesToSunrise !== null
      ? `Sunrise in ${formatDuration(solar.minutesToSunrise)}`
      : solar.minutesToSunset !== null
        ? `Sunset in ${formatDuration(solar.minutesToSunset)}`
        : length === null
          ? 'Sun times unavailable'
          : `Day length ${formatDuration(length)}`;
  const Marker = solar.phase === 'day' ? Sun : Moon;

  return (
    <WeatherStatSurface aria-labelledby={id} className={statFullRowClass}>
      <header className="flex min-h-12 items-center justify-between gap-1">
        <h3 id={id} className="flex items-center gap-2 text-sm font-semibold text-content-muted">
          <Sunrise aria-hidden="true" className="size-4 text-brand-text" strokeWidth={1.65} />
          Sunrise and sunset
        </h3>
        <MetricTooltip label="sunrise and sunset">
          Sunrise and sunset are shown in the selected location’s local time.
        </MetricTooltip>
      </header>
      <dl className="flex justify-between gap-4 tabular-nums">
        <div>
          <dt className="text-xs text-content-muted">Sunrise</dt>
          <dd className="mt-0.5 text-lg font-semibold">{formatLocalTime(sunrise)}</dd>
        </div>
        <div className="text-right">
          <dt className="flex items-center justify-end gap-1 text-xs text-content-muted">
            <Sunset aria-hidden="true" className="size-3" /> Sunset
          </dt>
          <dd className="mt-0.5 text-lg font-semibold">{formatLocalTime(sunset)}</dd>
        </div>
      </dl>
      <div
        data-sun-phase={solar.phase}
        aria-hidden="true"
        className="relative mx-1.5 mt-3 h-1.5 rounded-full bg-secondary"
      >
        {solar.progress !== null && (
          <>
            <span
              className="absolute inset-y-0 left-0 rounded-full bg-weather-sunny/55"
              style={{ width: `${solar.progress * 100}%` }}
            />
            <span
              style={{ left: `${solar.progress * 100}%` }}
              className={cn(
                'absolute top-1/2 grid size-5 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border bg-card',
                solar.phase === 'day' ? 'text-weather-sunny' : 'text-weather-cloud',
              )}
            >
              <Marker className="size-3.5" />
            </span>
          </>
        )}
      </div>
      <p className="mt-3 text-xs text-content-muted">{caption}</p>
    </WeatherStatSurface>
  );
}
