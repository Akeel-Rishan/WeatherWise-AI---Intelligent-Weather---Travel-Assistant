import { ArrowDown, ArrowUp, CloudRain, Droplet, Thermometer, Umbrella } from 'lucide-react';

import { StatCard } from '@/components/weather/stat-card';
import { formatWeatherNumber } from '@/lib/format-weather';
import { formatShortDate } from '@/lib/local-time';
import type { HistoricalWeatherResult } from '@/types/historical';

import { statsGridSize } from './history-layout';

export function StatsCards({ stats, units }: Pick<HistoricalWeatherResult, 'stats' | 'units'>) {
  const { temperature: temp, precipitation: rain, coverage } = stats;
  const reading = (value: number | null | undefined) => formatWeatherNumber(value, 'auto');
  const entries = [
    {
      icon: ArrowDown,
      label: 'Lowest temperature',
      value: reading(temp.min?.value),
      unit: units.temperature,
      caption: temp.min ? formatShortDate(temp.min.date) : 'Not available',
      tooltip: 'Lowest daily temperature in this period.',
    },
    {
      icon: ArrowUp,
      label: 'Highest temperature',
      value: reading(temp.max?.value),
      unit: units.temperature,
      caption: temp.max ? formatShortDate(temp.max.date) : 'Not available',
      tooltip: 'Highest daily temperature in this period.',
    },
    {
      icon: Thermometer,
      label: 'Average temperature',
      value: reading(temp.mean),
      unit: units.temperature,
      caption:
        temp.mean === null
          ? 'Not available'
          : `Avg high ${temp.meanMax === null ? '—' : reading(temp.meanMax) + units.temperature} / avg low ${temp.meanMin === null ? '—' : reading(temp.meanMin) + units.temperature}`,
      tooltip: 'Mean temperature across available days.',
    },
    {
      icon: Droplet,
      label: 'Total rainfall',
      value: reading(rain.total),
      unit: units.precipitation,
      caption:
        rain.averagePerDay === null
          ? 'Not available'
          : `Avg ${reading(rain.averagePerDay)} ${units.precipitation}/day`,
      tooltip: 'The sum of daily precipitation measurements.',
    },
    {
      icon: CloudRain,
      label: 'Rainy days',
      value: reading(rain.rainyDays),
      caption:
        rain.rainyDays === null
          ? 'Not available'
          : `of ${rain.rainyDays + (rain.dryDays ?? coverage.daysRequested - rain.rainyDays)} days`,
      tooltip: `Days with at least ${rain.rainyDayThresholdMm.toFixed(1)} ${units.precipitation}.`,
    },
    {
      icon: Umbrella,
      label: 'Wettest day',
      value: reading(rain.wettestDay?.value),
      unit: units.precipitation,
      caption: rain.wettestDay ? formatShortDate(rain.wettestDay.date) : 'Not available',
      tooltip: 'Day with the highest total precipitation.',
    },
  ];
  return (
    <section aria-label="Historical weather statistics" className={statsGridSize}>
      {entries.map((entry) => (
        <StatCard key={entry.label} {...entry} />
      ))}
    </section>
  );
}
