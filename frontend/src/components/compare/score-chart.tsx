'use client';

import { motion, shouldAnimate } from '@/lib/motion';
import { useSyncExternalStore } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { SkeletonBlock } from '@/components/ui/skeleton';
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion';
import { formatDay, formatTimeRange } from '@/lib/planner/format';
import type { Comparison } from '@/types/compare';
import { compareChartHeight } from './compare-skeleton';
import { DayMatrix } from './day-matrix';

const subscribe = () => () => undefined;
const color = (index: number) => 'var(--compare-' + (index + 1) + ')';
export function ScoreChart({ data }: { data: Comparison }) {
  const mounted = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const animate = shouldAnimate(usePrefersReducedMotion());
  const single = data.range.days === 1;
  const trips = data.destinations.map((d) => ({
    name: d.name,
    score: d.tripScore,
    index: d.index,
  }));
  const days = data.dayMatrix.map((d) => ({
    date: d.date,
    label: formatDay(d.relativeLabel, d.weekday),
    ...Object.fromEntries(d.cells.map((c) => ['d' + c.destinationIndex, c.score])),
  }));
  const chartRows: Record<string, unknown>[] = single ? trips : days;
  const text = data.winner?.headline ?? 'Destination suitability scores.';
  const tooltip = ({ active, label }: { active?: boolean; label?: string | number }) => {
    if (!active) return null;
    const day = single ? data.dayMatrix[0] : data.dayMatrix.find((d) => d.date === String(label));
    const places = single
      ? data.destinations.filter((d) => d.name === String(label))
      : data.destinations;
    return (
      <div className="max-w-64 rounded-lg border bg-popover p-2 text-xs text-popover-foreground shadow-sm">
        <p className="mb-1 font-semibold">{day?.date}</p>
        {places.map((place) => {
          const cell = day?.cells.find((c) => c.destinationIndex === place.index);
          return (
            <p className="wrap-anywhere" key={place.index}>
              {place.name} · {cell?.score ?? '—'} · {cell?.labelText ?? 'Not enough data'}
              {cell?.bestWindow
                ? ' · ' + formatTimeRange(cell.bestWindow.start, cell.bestWindow.end)
                : ''}
            </p>
          );
        })}
      </div>
    );
  };
  return (
    <section
      aria-label="Suitability chart"
      className="grid min-w-0 gap-3 rounded-2xl border bg-card p-4 sm:p-5"
    >
      <h2 className="text-lg font-semibold">Suitability scores</h2>
      <ul aria-label="Chart legend" className="flex flex-wrap gap-3 text-sm">
        {data.destinations.map((place) => (
          <li className="flex items-center gap-2" key={place.index}>
            <span data-compare-index={place.index} className="compare-index">
              {place.index + 1}
            </span>
            <span>{place.name}</span>
          </li>
        ))}
      </ul>
      <div
        role="img"
        aria-label={text}
        data-chart-motion={animate}
        className={compareChartHeight + ' min-w-0'}
      >
        {mounted ? (
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <BarChart
              data={chartRows}
              layout={single ? 'vertical' : 'horizontal'}
              margin={{ top: 8, right: 12, left: single ? 0 : -18, bottom: 4 }}
            >
              <CartesianGrid vertical={single} horizontal={!single} stroke="var(--border)" />
              {single ? (
                <XAxis
                  type="number"
                  domain={[0, 100]}
                  tick={{ fill: 'var(--content-muted)', fontSize: 10 }}
                />
              ) : (
                <XAxis
                  dataKey="date"
                  tickFormatter={(date: string) => days.find((d) => d.date === date)?.label ?? date}
                  minTickGap={12}
                  tick={{ fill: 'var(--content-muted)', fontSize: 10 }}
                />
              )}
              {single ? (
                <YAxis
                  dataKey="name"
                  type="category"
                  width={90}
                  tickFormatter={(name: string) =>
                    name.length > 13 ? name.slice(0, 12) + '…' : name
                  }
                  tick={{ fill: 'var(--content-muted)', fontSize: 10 }}
                />
              ) : (
                <YAxis
                  type="number"
                  domain={[0, 100]}
                  tick={{ fill: 'var(--content-muted)', fontSize: 10 }}
                />
              )}
              <Tooltip cursor={{ fill: 'var(--accent)' }} content={tooltip} />
              {single ? (
                <Bar
                  dataKey="score"
                  radius={[0, 4, 4, 0]}
                  isAnimationActive={animate}
                  animationDuration={motion.slow}
                >
                  {trips.map((d) => (
                    <Cell key={d.index} fill={color(d.index)} />
                  ))}
                </Bar>
              ) : (
                data.destinations.map((d) => (
                  <Bar
                    key={d.index}
                    dataKey={'d' + d.index}
                    name={d.name}
                    fill={color(d.index)}
                    radius={[3, 3, 0, 0]}
                    isAnimationActive={animate}
                    animationDuration={motion.slow}
                  />
                ))
              )}
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <SkeletonBlock className="size-full" />
        )}
      </div>
      <details>
        <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold">
          View data as table
        </summary>
        <DayMatrix data={data} compact />
      </details>
    </section>
  );
}
