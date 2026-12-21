'use client';

import { motion, shouldAnimate } from '@/lib/motion';
import { useId, useSyncExternalStore } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { SkeletonBlock } from '@/components/ui/skeleton';
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion';
import { formatHour, formatTimeRange } from '@/lib/planner/format';
import { scoreToBand, suitability } from '@/lib/planner/labels';
import type { ActivityPlan } from '@/types/activities';
import { plannerChartHeight } from './planner-skeleton';

const subscribe = () => () => undefined;
const missing = '—';
function value(reading: number | null, unit = '') {
  return reading === null ? missing : reading + unit;
}

export function HourlyScoreChart({ plan }: { plan: ActivityPlan }) {
  const mounted = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const animate = shouldAnimate(usePrefersReducedMotion());
  const pattern = useId();
  const rows = plan.hours.map((hour) => ({
    ...hour,
    chartScore: hour.score ?? (hour.eligible ? null : 4),
    band: scoreToBand(hour.score, plan.rules.bands),
  }));
  const best = rows.reduce<(typeof rows)[number] | null>(
    (winner, row) =>
      row.score !== null && (!winner || row.score > (winner.score ?? -1)) ? row : winner,
    null,
  );
  const window = plan.summary.bestWindow;
  const description = [
    best
      ? 'Highest hourly suitability ' + best.score + ' out of 100 at ' + formatHour(best.time)
      : 'No scored hours',
    window ? 'Best window ' + formatTimeRange(window.start, window.end) : null,
  ]
    .filter(Boolean)
    .join('. ');
  return (
    <section
      aria-label="Hourly activity scores"
      className="grid min-w-0 gap-3 rounded-2xl border bg-card p-4 sm:p-5"
    >
      <h2 className="text-lg font-semibold">Hourly suitability</h2>
      <p className="text-xs text-content-muted">Striped bars indicate ineligible hours.</p>
      <div
        role="img"
        aria-label={description}
        data-chart-motion={animate}
        className={plannerChartHeight + ' min-w-0'}
      >
        {mounted ? (
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <BarChart data={rows} margin={{ left: -18, right: 5, top: 8, bottom: 4 }}>
              <defs>
                <pattern
                  id={pattern}
                  width="5"
                  height="5"
                  patternUnits="userSpaceOnUse"
                  patternTransform="rotate(45)"
                >
                  <path d="M 0 0 L 0 5" stroke="var(--content-muted)" strokeWidth="2" />
                </pattern>
              </defs>
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis
                dataKey="time"
                minTickGap={22}
                tick={{ fill: 'var(--content-muted)', fontSize: 10 }}
                tickFormatter={formatHour}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                domain={[0, 100]}
                ticks={[0, 25, 50, 75, 100]}
                tick={{ fill: 'var(--content-muted)', fontSize: 10 }}
                axisLine={false}
                tickLine={false}
              />
              {plan.rules.bands
                .filter((band) => band.min > 0)
                .map((band) => (
                  <ReferenceLine
                    key={band.min}
                    y={band.min}
                    stroke="var(--content-muted)"
                    strokeDasharray="3 4"
                    opacity={0.6}
                  />
                ))}
              <Tooltip
                cursor={{ fill: 'var(--accent)' }}
                content={({ active, payload }) => {
                  const hour = rows.find((row) => row.time === payload?.[0]?.payload?.time);
                  if (!active || !hour) return null;
                  return (
                    <div className="grid gap-1 rounded-lg border bg-popover p-2 text-xs text-popover-foreground shadow-sm">
                      <strong>
                        {formatHour(hour.time)} ·{' '}
                        {hour.eligible ? value(hour.score, '/100') : hour.ineligibleReason}
                      </strong>
                      <span>{hour.condition}</span>
                      <span>
                        Rain {value(hour.rainChance, '%')} · Feels like{' '}
                        {value(hour.feelsLike, plan.units.temperature)}
                      </span>
                      <span>Wind {value(hour.windSpeed, ' ' + plan.units.wind)}</span>
                    </div>
                  );
                }}
              />
              <Bar
                dataKey="chartScore"
                radius={[3, 3, 0, 0]}
                isAnimationActive={animate}
                animationDuration={motion.slow}
              >
                {rows.map((row) => (
                  <Cell
                    key={row.time}
                    fill={
                      row.eligible
                        ? 'var(--suitability-' + suitability[row.band].tone + ')'
                        : 'url(#' + pattern + ')'
                    }
                  />
                ))}
              </Bar>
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
        <div className="relative overflow-x-auto">
          <table className="w-full min-w-110 text-left text-xs">
            <caption className="sr-only">Hourly suitability and forecast readings</caption>
            <thead>
              <tr>
                {['Local hour', 'Suitability', 'Rain', 'Feels like', 'Wind', 'Condition'].map(
                  (name) => (
                    <th scope="col" key={name} className="border-b px-2 py-2">
                      {name}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.time}>
                  <th scope="row" className="border-b px-2 py-2">
                    {formatHour(row.time)}
                  </th>
                  <td className="border-b px-2 py-2">
                    {row.eligible
                      ? value(row.score, '/100') + ' · ' + suitability[row.band].text
                      : row.ineligibleReason}
                  </td>
                  <td className="border-b px-2 py-2">{value(row.rainChance, '%')}</td>
                  <td className="border-b px-2 py-2">
                    {value(row.feelsLike, plan.units.temperature)}
                  </td>
                  <td className="border-b px-2 py-2">
                    {value(row.windSpeed, ' ' + plan.units.wind)}
                  </td>
                  <td className="border-b px-2 py-2">{row.condition}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
