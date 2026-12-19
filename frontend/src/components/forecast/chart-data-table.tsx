import type { ReactNode } from 'react';

import { type ForecastChartRow, getRainReading, getChartRowLabel } from '@/lib/chart-data';
import { formatPercent, formatPrecipitation, formatTemp } from '@/lib/format-weather';
import type { WeatherUnits } from '@/types/weather';

import type { ForecastRange } from './chart-presentation';

export function ChartDataTable({
  rows,
  range,
  units,
  period,
}: {
  rows: ForecastChartRow[];
  range: ForecastRange;
  units: WeatherUnits;
  period: string;
}) {
  const temp = (value: number | null) =>
    formatTemp(value, { unitSymbol: units.temperature, withUnit: true, precision: 1 });
  const headers =
    range === 'daily'
      ? [
          'Date',
          'High',
          'Low',
          'Feels-like high',
          'Feels-like low',
          'Peak rain chance',
          'Precipitation',
        ]
      : ['Local time', 'Temperature', 'Feels like', 'Rain chance', 'Precipitation'];

  return (
    <ChartTableDisclosure>
      <div
        role="region"
        aria-label={`Forecast data table for ${period}`}
        tabIndex={0}
        className="forecast-scroll mt-1 max-h-64 overflow-auto overscroll-contain rounded-lg border focus-visible:-outline-offset-2"
      >
        <table className="w-full border-collapse text-left text-xs tabular-nums">
          <caption className="sr-only">Weather readings for {period}</caption>
          <thead className="sticky top-0 bg-secondary text-content-muted">
            <tr>
              {headers.map((header) => (
                <th key={header} scope="col" className="px-2 py-2 font-semibold whitespace-nowrap">
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map((row) => {
              const { key, probability, amount } = getRainReading(row);
              const temperatures =
                'time' in row
                  ? [temp(row.temperature), temp(row.feelsLike)]
                  : [
                      temp(row.tempMax),
                      temp(row.tempMin),
                      temp(row.feelsLikeMax),
                      temp(row.feelsLikeMin),
                    ];
              const values = [
                ...temperatures,
                formatPercent(probability),
                formatPrecipitation(amount, units.precipitation),
              ];
              return (
                <tr key={key}>
                  <th scope="row" className="px-2 py-2 font-medium whitespace-nowrap">
                    {getChartRowLabel(row)}
                  </th>
                  {values.map((value, index) => (
                    <td key={headers[index + 1]} className="px-2 py-2 whitespace-nowrap">
                      {value}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </ChartTableDisclosure>
  );
}

export function ChartTableDisclosure({ children }: { children: ReactNode }) {
  return (
    <details className="group text-sm">
      <summary className="flex min-h-10 cursor-pointer items-center gap-2 rounded-md px-1 text-sm font-medium text-brand-text marker:text-brand-text">
        <span aria-hidden="true" className="text-xs group-open:rotate-90">
          ▸
        </span>
        View data as table
      </summary>
      {children}
    </details>
  );
}
