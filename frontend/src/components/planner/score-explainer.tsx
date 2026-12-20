import type { ActivityPlan } from '@/types/activities';
import { formatTimeRange } from '@/lib/planner/format';

export function ScoreExplainer({ plan }: { plan: ActivityPlan }) {
  const { rules } = plan;
  const highest = [...rules.weights].sort((a, b) => b.weight - a.weight)[0];
  const temp = rules.idealTemperature;
  const time = (hour: number) => String(hour).padStart(2, '0') + ':00';
  return (
    <details className="min-w-0 rounded-2xl border bg-card px-4 sm:px-5">
      <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold">
        How suitability is scored
      </summary>
      <div className="space-y-2 pb-4 text-sm text-content-muted">
        {highest && (
          <p>
            {highest.label} carries the most weight for {plan.activity.label}.
          </p>
        )}
        <ul className="grid grid-cols-1 gap-2 rounded-lg border p-3 sm:grid-cols-2">
          {rules.weights.map((item) => (
            <li className="flex justify-between gap-2" key={item.factor}>
              <span>{item.label}</span>
              <span className="font-semibold tabular-nums">{Math.round(item.weight * 100)}%</span>
            </li>
          ))}
        </ul>
        <p>
          Ideal feels-like temperature {temp.min}–{temp.max}
          {plan.units.temperature}
        </p>
        <p>
          Usual hours {formatTimeRange(time(rules.hours.from), time(rules.hours.to))} · Daylight{' '}
          {rules.daylight.replaceAll('_', ' ')}
        </p>
        <p>
          {rules.windowFormula}. Rules version {rules.rulesVersion}.
        </p>
      </div>
    </details>
  );
}
