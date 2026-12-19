import { Info } from 'lucide-react';

import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { dayHasWeatherData } from '@/lib/historical/chart-rows';
import { formatShortDate } from '@/lib/local-time';
import type { HistoricalWeatherResult } from '@/types/historical';

export function DataQualityNotices({ result }: { result: HistoricalWeatherResult }) {
  const { provisionalDays, coverage } = result.stats;
  if (!provisionalDays && !coverage.daysMissing) return null;
  const missing = result.daily.filter((row) => !dayHasWeatherData(row));
  const dates = missing.slice(0, 5).map(({ date }) => formatShortDate(date));
  const remainder = missing.length - dates.length;
  return (
    <aside
      aria-label="Data quality"
      className="flex items-start gap-2 rounded-xl border bg-muted/55 px-3 py-2.5 text-sm text-content-muted"
    >
      <Info aria-hidden className="mt-0.5 size-4 shrink-0 text-brand-text" />
      <ul className="grid gap-1">
        {provisionalDays > 0 && (
          <li>
            The latest {provisionalDays} {provisionalDays === 1 ? 'day uses' : 'days use'}{' '}
            preliminary model data and may be revised.{' '}
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  className="inline-flex min-h-10 items-center rounded-sm px-1 text-xs font-medium text-brand-text underline"
                >
                  About preliminary data
                </button>
              </TooltipTrigger>
              <TooltipContent className="max-w-60">
                The historical archive takes time to update. Recent days use weather model estimates
                until archived readings are available.
              </TooltipContent>
            </Tooltip>
          </li>
        )}
        {coverage.daysMissing > 0 && (
          <li>
            Weather data isn’t available for {coverage.daysMissing} of {coverage.daysRequested}{' '}
            days.
            {dates.length > 0 &&
              ` ${dates.join(', ')}${remainder > 0 ? ` and ${remainder} more` : ''}.`}
          </li>
        )}
      </ul>
    </aside>
  );
}
