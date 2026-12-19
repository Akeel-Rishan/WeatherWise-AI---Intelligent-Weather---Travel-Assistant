import { cn } from '@/lib/utils';
import type { WeatherUnits } from '@/types/weather';

import type { ForecastRange, ForecastTab } from './chart-presentation';

type LegendItem = { name: string; type: 'solid' | 'dashed' | 'bar'; color: string };

export function ChartLegend({
  tab,
  range,
  amount,
  probability,
  precipitationUnit,
}: {
  tab: ForecastTab;
  range: ForecastRange;
  amount: boolean;
  probability: boolean;
  precipitationUnit: WeatherUnits['precipitation'];
}) {
  const entries: LegendItem[] =
    tab === 'temperature'
      ? [
          {
            name: range === 'hourly' ? 'Temperature' : 'High',
            type: 'solid',
            color: 'border-brand-text',
          },
          {
            name: range === 'hourly' ? 'Feels like' : 'Low',
            type: 'dashed',
            color: 'border-weather-snow',
          },
        ]
      : [
          ...(probability
            ? [
                {
                  name: range === 'daily' ? 'Peak rain chance' : 'Rain chance',
                  type: 'bar' as const,
                  color: 'bg-weather-rain',
                },
              ]
            : []),
          ...(amount
            ? [
                {
                  name: `Precipitation (${precipitationUnit})`,
                  type: 'dashed' as const,
                  color: 'border-weather-snow',
                },
              ]
            : []),
        ];
  return (
    <ul
      aria-label="Chart legend"
      className="flex min-h-8 flex-wrap items-center gap-x-4 gap-y-1 py-1.5 text-xs text-content-muted"
    >
      {entries.map(({ name, type, color }) => (
        <li key={name} className="flex items-center gap-1.5 whitespace-nowrap">
          <span
            aria-hidden="true"
            className={cn(
              color,
              type === 'bar' ? 'h-2 w-2 rounded-sm' : 'w-4 border-t-2',
              type === 'dashed' && 'border-dashed',
            )}
          />
          {name}
        </li>
      ))}
    </ul>
  );
}
