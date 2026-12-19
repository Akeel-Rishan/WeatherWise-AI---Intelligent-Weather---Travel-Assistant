'use client';

import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react';
import { type KeyboardEvent, useEffect, useId, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  formatShortDate,
  getNowInTimezone,
  getWeekdayName,
  isMidnightHour,
} from '@/lib/local-time';
import type { AppErrorView } from '@/lib/errors';
import { cn } from '@/lib/utils';
import type { HourlyForecastItem, WeatherUnits } from '@/types/weather';

import {
  ForecastPanel,
  hourlyItemClass,
  timelineHeaderClass,
  timelineTrackClass,
} from './forecast-layout';
import { HourlyItem } from './hourly-item';

export function getHourlyTitle(date: string | null) {
  return date ? `${getWeekdayName(date)}, ${formatShortDate(date)} · hourly` : 'Next 24 hours';
}

export function TimelineTrackSkeleton() {
  return (
    <div aria-hidden="true" className={cn(timelineTrackClass, 'overflow-hidden')}>
      {Array.from({ length: 24 }, (_, index) => (
        <div key={index} className={cn(hourlyItemClass, 'gap-1.5')}>
          <Skeleton className="mt-2 h-3 w-9" />
          <Skeleton className="size-6 rounded-md" />
          <Skeleton className="h-4 w-7" />
          <Skeleton className="h-2.5 w-9" />
        </div>
      ))}
    </div>
  );
}

export function HourlyTimeline({
  hourly,
  unit,
  date,
  timeZone,
  pending = false,
  loading = false,
  error,
  retrying = false,
  onRetry,
  onClear,
}: {
  hourly: readonly HourlyForecastItem[];
  unit: WeatherUnits['temperature'];
  date: string | null;
  timeZone: string;
  pending?: boolean;
  loading?: boolean;
  error?: AppErrorView;
  retrying?: boolean;
  onRetry: () => void;
  onClear: () => void;
}) {
  const id = useId();
  const track = useRef<HTMLDivElement>(null);
  const [ends, setEnds] = useState({ back: false, forward: false });
  const hasHours = hourly.length > 0;
  const showTrack = !loading && !error && hasHours;

  function updateEnds() {
    const node = track.current;
    if (!node) return;
    const next = {
      back: node.scrollLeft > 2,
      forward: node.scrollLeft + node.clientWidth < node.scrollWidth - 2,
    };
    setEnds((previous) =>
      previous.back === next.back && previous.forward === next.forward ? previous : next,
    );
  }

  useEffect(() => {
    const node = track.current;
    if (!node || !showTrack) return;
    let frame = 0;
    const start = () => {
      const here = getNowInTimezone(timeZone).dateIso;
      const target = date && (here.slice(0, 10) === date ? here.slice(0, 13) : date + 'T06');
      const first = node.querySelector<HTMLElement>('[data-hour]');
      const entry = target ? node.querySelector<HTMLElement>(`[data-hour^="${target}"]`) : first;
      if (first && entry) node.scrollLeft = entry.offsetLeft - first.offsetLeft;
      updateEnds();
    };
    frame = requestAnimationFrame(start);
    const observer = new ResizeObserver(updateEnds);
    observer.observe(node);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [date, timeZone, showTrack]);

  function scroll(direction: -1 | 1) {
    const node = track.current;
    if (!node) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? true;
    // A cell is 80 px wide with an 8 px gap.
    node.scrollBy({ left: direction * 440, behavior: reduce ? 'instant' : 'smooth' });
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    scroll(event.key === 'ArrowLeft' ? -1 : 1);
  }

  return (
    <ForecastPanel aria-busy={loading || pending}>
      <div className={timelineHeaderClass}>
        <h3 id={id} className="text-sm leading-snug font-semibold sm:text-base">
          {getHourlyTitle(date)}
        </h3>
        <div className="flex shrink-0 items-center gap-1">
          {date && (
            <Button
              type="button"
              variant="ghost"
              aria-label="Back to next 24 hours"
              onClick={onClear}
              className="h-10 gap-1 px-2 text-xs text-content-muted"
            >
              <ArrowLeft aria-hidden="true" className="size-3.5" />
              <span className="min-[425px]:hidden">Back</span>
              <span className="hidden min-[425px]:inline">Back to next 24 hours</span>
            </Button>
          )}
          <div className="hidden items-center gap-1 md:flex">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-10"
              aria-label="Scroll back"
              disabled={!showTrack || !ends.back}
              onClick={() => scroll(-1)}
            >
              <ChevronLeft aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-10"
              aria-label="Scroll forward"
              disabled={!showTrack || !ends.forward}
              onClick={() => scroll(1)}
            >
              <ChevronRight aria-hidden="true" />
            </Button>
          </div>
        </div>
      </div>
      {loading ? (
        <div aria-label="Loading hourly forecast">
          <span className="sr-only">Loading hourly forecast</span>
          <TimelineTrackSkeleton />
        </div>
      ) : error ? (
        <ErrorState
          variant="inline"
          className="min-h-36 flex-wrap content-center"
          titleLevel="h3"
          error={error}
          onRetry={onRetry}
          isRetrying={retrying}
        />
      ) : !hasHours ? (
        <p className="flex h-36 items-center px-1 text-sm text-content-muted">
          There are no hourly readings for this period.
        </p>
      ) : (
        <div className={cn('relative', pending && 'opacity-65 motion-safe:transition-opacity')}>
          <div
            ref={track}
            role="region"
            aria-labelledby={id}
            tabIndex={0}
            onScroll={updateEnds}
            onKeyDown={onKeyDown}
            className="forecast-scroll relative h-36 snap-x snap-proximity scroll-px-1 overflow-x-auto overscroll-x-contain rounded-lg focus-visible:-outline-offset-2"
          >
            <ol className={cn(timelineTrackClass, 'h-full w-max')} role="list">
              {hourly.map((hour, index) => (
                <HourlyItem
                  key={hour.time}
                  hour={hour}
                  unit={unit}
                  now={!date && index === 0}
                  midnight={!date && index > 0 && isMidnightHour(hour.time)}
                />
              ))}
            </ol>
          </div>
          {ends.back && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-1.5 left-0 w-4 bg-linear-to-r from-card/85 to-transparent"
            />
          )}
          {ends.forward && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-1.5 right-0 w-4 bg-linear-to-l from-card/85 to-transparent"
            />
          )}
        </div>
      )}
    </ForecastPanel>
  );
}
import { ErrorState } from '@/components/feedback/error-state';
