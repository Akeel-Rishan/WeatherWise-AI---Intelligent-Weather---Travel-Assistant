import { useId } from 'react';

import { Skeleton } from '@/components/ui/skeleton';
import { getWeekRange } from '@/lib/forecast-week';
import { formatShortDate, getRelativeDayLabel } from '@/lib/local-time';
import { cn } from '@/lib/utils';
import type { DailyForecastItem, WeatherUnits } from '@/types/weather';

import { DailyForecastCard } from './daily-forecast-card';
import { dailyCardClass, dailyGridClass, ForecastPanel } from './forecast-layout';

export function DailyCardsSkeleton() {
  return (
    <div aria-hidden="true" className={cn(dailyGridClass, 'forecast-scroll p-0.5')}>
      {Array.from({ length: 5 }, (_, index) => (
        <div key={index} className={dailyCardClass}>
          <Skeleton className="h-4 w-11" />
          <Skeleton className="size-6 rounded-md" />
          <Skeleton className="h-3 w-9" />
          <Skeleton className="h-2 w-full" />
        </div>
      ))}
    </div>
  );
}

export function DailyForecastCards({
  daily,
  today,
  unit,
  selectedDate,
  onSelect,
}: {
  daily: readonly DailyForecastItem[];
  today: string;
  unit: WeatherUnits['temperature'];
  selectedDate: string | null;
  onSelect: (date: string) => void;
}) {
  const id = useId();
  const week = daily.slice(0, 5);
  const range = getWeekRange(week);
  return (
    <ForecastPanel>
      <h3 id={id} className="flex min-h-11 items-center text-sm font-semibold sm:text-base">
        5-day forecast
      </h3>
      {week.length ? (
        <div
          className={cn(dailyGridClass, 'forecast-scroll p-0.5')}
          role="group"
          aria-labelledby={id}
        >
          {week.map((day) => (
            <DailyForecastCard
              key={day.date}
              day={day}
              today={today}
              unit={unit}
              range={range}
              selected={day.date === selectedDate}
              onSelect={onSelect}
            />
          ))}
        </div>
      ) : (
        <p className="py-3 text-sm text-content-muted">Daily data is unavailable.</p>
      )}
      <p className="flex min-h-7 items-end text-xs text-content-muted" aria-live="polite">
        {selectedDate
          ? `${getRelativeDayLabel(selectedDate, today)} · ${formatShortDate(selectedDate)}`
          : 'Select a day to see its hourly breakdown.'}
      </p>
    </ForecastPanel>
  );
}
