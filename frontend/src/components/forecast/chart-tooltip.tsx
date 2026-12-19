import { getChartRowLabel, getRainReading, type ForecastChartRow } from '@/lib/chart-data';
import { formatPercent, formatPrecipitation, formatTemp } from '@/lib/format-weather';
import type { WeatherUnits } from '@/types/weather';

import type { ForecastTab } from './chart-presentation';

export function ChartTooltip({
  row,
  tab,
  units,
}: {
  row?: ForecastChartRow;
  tab: ForecastTab;
  units: WeatherUnits;
}) {
  if (!row) return null;
  const temp = (value: number | null) =>
    formatTemp(value, { unitSymbol: units.temperature, withUnit: true, precision: 1 });
  const { probability, amount } = getRainReading(row);
  const amounts =
    tab === 'rain'
      ? [
          ['Rain chance', formatPercent(probability)],
          ['Precipitation', formatPrecipitation(amount, units.precipitation)],
        ]
      : 'time' in row
        ? [
            ['Temperature', temp(row.temperature)],
            ['Feels like', temp(row.feelsLike)],
            ['Humidity', formatPercent(row.humidity)],
          ]
        : [
            ['High', temp(row.tempMax)],
            ['Low', temp(row.tempMin)],
          ];

  return (
    <div className="min-w-32 max-w-44 rounded-xl border bg-popover px-2.5 py-2 text-xs text-popover-foreground shadow-md">
      <p className="font-semibold">{getChartRowLabel(row)}</p>
      <p className="mt-0.5 max-w-full text-content-muted">{row.condition}</p>
      <dl className="mt-1.5 grid grid-cols-[1fr_auto] gap-x-2 gap-y-0.5 tabular-nums">
        {amounts.map(([key, value]) => (
          <div key={key} className="contents">
            <dt className="text-content-muted">{key}</dt>
            <dd className="text-right font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
