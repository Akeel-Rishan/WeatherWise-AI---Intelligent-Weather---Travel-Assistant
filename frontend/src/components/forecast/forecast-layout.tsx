import type { ComponentProps } from 'react';

import { cn } from '@/lib/utils';

export const timelineHeaderClass = 'flex min-h-11 min-w-0 items-center justify-between gap-1.5';
export const timelineTrackClass = 'flex h-36 min-w-0 gap-2 px-1 pt-1 pb-2';
export const hourlyItemClass =
  'flex h-[7.75rem] w-20 shrink-0 snap-start flex-col items-center rounded-xl border px-1.5 pt-1.5 pb-2 text-center';
export const dailyGridClass =
  'grid min-w-0 gap-2 sm:grid-flow-col sm:auto-cols-[minmax(136px,1fr)] sm:snap-x sm:snap-proximity sm:overflow-x-auto lg:auto-cols-fr lg:grid-flow-row lg:grid-cols-5 lg:gap-3 lg:overflow-visible';
export const dailyCardClass =
  'grid h-[5.5rem] min-w-0 grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)_minmax(0,0.75fr)_minmax(0,1fr)] items-center gap-1.5 rounded-xl border px-2.5 text-left sm:h-48 sm:snap-start sm:grid-cols-1 sm:content-between sm:gap-2 sm:p-3';
export const chartHeightClass = 'h-[220px] w-full min-w-0 lg:h-[280px]';
export const chartControlsClass =
  'flex min-h-11 flex-wrap items-center justify-between gap-2 max-[359px]:flex-col max-[359px]:items-start';
export const forecastHeadingId = 'dashboard-forecast-heading';

export function ForecastPanel({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      className={cn('min-w-0 rounded-2xl border bg-card p-3 shadow-xs sm:p-4', className)}
      {...props}
    />
  );
}
