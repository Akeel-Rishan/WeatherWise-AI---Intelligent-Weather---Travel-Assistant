'use client';

import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight } from 'lucide-react';
import { useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { WeatherIcon } from '@/components/weather/weather-icon';
import { formatPrecipitation, formatTemp, formatWind } from '@/lib/format-weather';
import { paginate, sortDailyRows } from '@/lib/historical/table';
import { formatShortDate } from '@/lib/local-time';
import type { HistoricalDailyRecord, HistoricalUnits } from '@/types/historical';

const pageSize = 15;
const headers = ['Condition', 'High', 'Low', 'Mean', 'Rain', 'Max wind', 'Source'];
const cell = 'px-3 py-2 text-left whitespace-nowrap';
const sticky = 'sticky left-0 z-10 border-r';

export function HistoricalDataTable({
  daily,
  units,
  compact = false,
}: {
  daily: readonly HistoricalDailyRecord[];
  units: HistoricalUnits;
  compact?: boolean;
}) {
  const [order, setOrder] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const sorted = useMemo(() => sortDailyRows(daily, order), [daily, order]);
  const list = paginate(sorted, page, pageSize);
  const temp = (value: number | null) =>
    formatTemp(value, { unitSymbol: units.temperature, withUnit: true, precision: 1 });
  const SortIcon = order === 'asc' ? ArrowUp : ArrowDown;
  return (
    <>
      <div
        tabIndex={0}
        role="region"
        aria-label={compact ? 'Chart measurements' : 'Daily weather records'}
        className="forecast-scroll min-w-0 overflow-x-auto rounded-lg border focus-visible:-outline-offset-2"
      >
        <table className="w-full border-collapse text-xs tabular-nums sm:text-sm">
          <caption className="sr-only">
            {compact ? 'Historical chart measurements by date' : 'Daily historical weather by date'}
          </caption>
          <thead className="bg-secondary">
            <tr>
              <th
                scope="col"
                aria-sort={order === 'asc' ? 'ascending' : 'descending'}
                className={`${sticky} bg-secondary px-1 text-left`}
              >
                <Button
                  type="button"
                  variant="ghost"
                  className="min-h-11 min-w-20 px-2 text-xs"
                  aria-label="Date, change sort order"
                  onClick={() => {
                    setOrder(order === 'asc' ? 'desc' : 'asc');
                    setPage(1);
                  }}
                >
                  Date <SortIcon aria-hidden="true" />
                </Button>
              </th>
              {headers.map((header) => (
                <th key={header} scope="col" className={cell}>
                  {header === 'Rain' ? `Rain (${units.precipitation})` : header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y">
            {list.rows.map((day) => (
              <tr key={day.date} className="h-11">
                <th scope="row" className={`${cell} ${sticky} bg-card font-medium`}>
                  <time dateTime={day.date}>
                    {day.weekday} {formatShortDate(day.date)}
                  </time>
                </th>
                <td className={cell}>
                  <span className="flex items-center gap-2">
                    <WeatherIcon
                      condition={day.condition}
                      decorative
                      size="sm"
                      className="text-brand-text"
                    />
                    {day.condition.code === null ? '—' : day.condition.label}
                  </span>
                </td>
                {[day.temperatureMax, day.temperatureMin, day.temperatureMean].map(
                  (value, index) => (
                    <td className={cell} key={index}>
                      {temp(value)}
                    </td>
                  ),
                )}
                <td className={cell}>
                  {formatPrecipitation(day.precipitationSum, units.precipitation)}
                </td>
                <td className={cell}>{formatWind(day.windSpeedMax, units.wind)}</td>
                <td className={cell}>
                  {day.provisional ? (
                    <Badge variant="secondary">Preliminary</Badge>
                  ) : (
                    <span className="text-content-muted">Archive</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {list.totalPages > 1 && (
        <nav
          aria-label={compact ? 'Chart data pages' : 'Historical record pages'}
          className="mt-2 flex min-h-11 flex-wrap items-center justify-between gap-1"
        >
          <p aria-live="polite" className="text-xs text-content-muted">
            Rows {list.first}–{list.last} of {daily.length}
          </p>
          <div className="flex gap-1">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-11"
              aria-label="Previous page"
              disabled={list.page <= 1}
              onClick={() => setPage(list.page - 1)}
            >
              <ChevronLeft aria-hidden />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-11"
              aria-label="Next page"
              disabled={list.page >= list.totalPages}
              onClick={() => setPage(list.page + 1)}
            >
              <ChevronRight aria-hidden />
            </Button>
          </div>
        </nav>
      )}
    </>
  );
}
