import { Info, type LucideIcon } from 'lucide-react';
import { type ReactNode, useId } from 'react';

import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { missingWeatherValue } from '@/lib/format-weather';

import { WeatherStatSurface } from './weather-layout';

export function MetricTooltip({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="-mr-1 size-10 shrink-0 rounded-lg text-content-muted"
          aria-label={`About ${label.toLowerCase()}`}
        >
          <Info aria-hidden="true" className="size-3.5" />
        </Button>
      </TooltipTrigger>
      <TooltipContent className="max-w-60">{children}</TooltipContent>
    </Tooltip>
  );
}

export function StatCard({
  icon: Icon,
  label,
  value,
  valueLabel,
  unit,
  caption,
  visual,
  aside,
  tooltip,
  className,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  valueLabel?: string;
  unit?: string;
  caption?: ReactNode;
  visual?: ReactNode;
  aside?: ReactNode;
  tooltip: string;
  className?: string;
}) {
  const id = useId();
  return (
    <WeatherStatSurface aria-labelledby={id} className={className}>
      <header className="flex min-h-12 min-w-0 items-center justify-between gap-0.5">
        <h3
          id={id}
          className="flex min-w-0 items-center gap-1.5 text-xs leading-tight font-semibold text-content-muted sm:gap-2 sm:text-sm"
        >
          <Icon aria-hidden="true" className="size-4 shrink-0 text-brand-text" strokeWidth={1.65} />
          {label}
        </h3>
        <MetricTooltip label={label}>{tooltip}</MetricTooltip>
      </header>
      <div className="min-h-16 min-w-0 flex-1">
        <div className="flex min-w-0 items-start justify-between gap-1 sm:gap-2">
          <p className="weather-stat-value flex min-h-8 min-w-0 flex-wrap items-baseline gap-x-1 text-[clamp(1.375rem,2.4vw,2rem)] leading-tight font-semibold tracking-tight tabular-nums">
            {valueLabel && <span className="sr-only">{valueLabel}</span>}
            <span aria-hidden={valueLabel ? true : undefined}>{value}</span>
            {unit && value !== missingWeatherValue && (
              <span
                aria-hidden={valueLabel ? true : undefined}
                className="text-xs font-medium tracking-normal text-content-muted"
              >
                {unit}
              </span>
            )}
          </p>
          {aside}
        </div>
        {caption && <div className="mt-1 text-xs leading-4 text-content-muted">{caption}</div>}
      </div>
      {visual && <div className="mt-2">{visual}</div>}
    </WeatherStatSurface>
  );
}
