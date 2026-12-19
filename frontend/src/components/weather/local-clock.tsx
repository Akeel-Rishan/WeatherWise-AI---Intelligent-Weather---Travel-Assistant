'use client';

import { Clock3 } from 'lucide-react';

import { useNow } from '@/hooks/use-now';
import {
  formatLocalDateLong,
  formatLocalTime,
  formatUtcOffset,
  getNowInTimezone,
} from '@/lib/local-time';
import type { WeatherLocation } from '@/types/weather';

export function LocalClock({ location }: { location: WeatherLocation }) {
  const now = useNow();
  const { timezone, timezoneAbbreviation, utcOffsetSeconds } = location;
  const { dateIso } = getNowInTimezone(timezone, now);
  const abbreviation =
    timezoneAbbreviation && !/^(GMT|UTC)(?:[+-]|$)/.test(timezoneAbbreviation)
      ? ` (${timezoneAbbreviation})`
      : '';
  return (
    <div className="text-xs leading-5 text-content-muted">
      <p className="flex items-center gap-1.5 font-semibold">
        <Clock3 aria-hidden="true" className="size-3.5" />
        Local time
      </p>
      <p className="font-medium text-foreground tabular-nums">
        <time dateTime={dateIso} aria-label={`Local time in ${timezone}`}>
          {formatLocalTime(dateIso)}
        </time>
        <span aria-hidden="true"> · </span>
        {formatLocalDateLong(dateIso)}
      </p>
      <p>
        {timezone}
        {abbreviation} · {formatUtcOffset(utcOffsetSeconds)}
      </p>
    </div>
  );
}
