import { CloudRain, Info, ShieldAlert } from 'lucide-react';
import { formatTimeRange } from '@/lib/planner/format';
import { displayReading, titleCase } from '@/lib/trip/format';
import type { TripPlan } from '@/types/trip';
export function TripAdvice({ plan }: { plan: TripPlan }) {
  const rain = plan.rainPreparation;
  const hasRainReadings =
    rain.peakChance !== null || plan.days.some((day) => day.rainTotalMm !== null);
  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-2">
      <section
        aria-label="Rain preparation"
        className="min-w-0 space-y-3 rounded-2xl border bg-card p-4"
      >
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <CloudRain aria-hidden className="size-5" />
          Rain preparation
        </h2>
        <p className="text-sm font-medium">
          {hasRainReadings
            ? titleCase(rain.level) + ' rain concern'
            : 'Rain readings unavailable for these hours'}
          {rain.peakChance !== null ? ' · Peak chance ' + rain.peakChance + '%' : ''}
          {rain.peakWeekday ? ' on ' + rain.peakWeekday : ''}
        </p>
        <ul className="space-y-2 text-sm text-content-muted">
          {rain.tips.map((tip) => (
            <li key={tip}>{tip}</li>
          ))}
        </ul>
        {rain.rainDays.length > 0 && (
          <ul className="divide-y text-sm">
            {rain.rainDays.map((day) => (
              <li key={day.date} className="py-2">
                {day.weekday} · {displayReading(day.peakChance, '%')} ·{' '}
                {displayReading(day.totalMm, ' ' + plan.units.precipitation)}
                {day.windows.length > 0 && (
                  <p className="text-xs text-content-muted">
                    {day.windows
                      .map((window) => formatTimeRange(window.from, window.to))
                      .join(', ')}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
      <section
        aria-label="Travel considerations"
        className="space-y-3 rounded-2xl border bg-card p-4"
      >
        <h2 className="text-lg font-semibold">Travel considerations</h2>
        <ul className="space-y-2 text-sm">
          {plan.considerations.map((item, index) => {
            const Icon = item.severity === 'caution' ? ShieldAlert : Info;
            return (
              <li className="flex gap-2" key={item.kind + '-' + index}>
                <Icon aria-hidden className="mt-0.5 size-4 shrink-0" />
                {item.text}
              </li>
            );
          })}
        </ul>
        {plan.warnings.officialWarningsReminder && (
          <p className="flex gap-2 rounded-lg bg-danger-surface p-3 text-sm text-danger-text">
            <ShieldAlert aria-hidden className="size-4 shrink-0" />
            Check official local weather warnings before travelling.
          </p>
        )}
        {plan.horizonNote && <p className="text-sm text-content-muted">{plan.horizonNote}</p>}
        {plan.notes.map((note) => (
          <p key={note} className="text-xs text-content-muted">
            {note}
          </p>
        ))}
        <p className="text-xs text-content-muted">{plan.disclaimer}</p>
      </section>
      {plan.alternatives.length > 0 && (
        <section className="min-w-0 space-y-3 rounded-2xl border bg-card p-4 lg:col-span-2">
          <h2 className="text-lg font-semibold">Alternative ideas</h2>
          {plan.alternatives.map((item) => (
            <div key={item.trigger} className="space-y-2 text-sm">
              <p>{item.text}</p>
              <ul className="flex flex-wrap gap-2">
                {item.pool.map((idea) => (
                  <li key={idea} className="rounded-full border bg-muted px-2.5 py-1">
                    {idea}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
