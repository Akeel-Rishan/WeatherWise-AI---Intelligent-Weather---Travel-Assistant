import { formatTimeRange } from '@/lib/planner/format';
import type { ActivityPlan } from '@/types/activities';
import { SuitabilityBadge } from './score-gauge';

export function WindowsList({ windows }: { windows: ActivityPlan['windows'] }) {
  return (
    <section
      aria-label="Ranked activity windows"
      className="grid min-w-0 gap-3 rounded-2xl border bg-card p-4 sm:p-5"
    >
      <h2 className="text-lg font-semibold">Best windows</h2>
      {windows.length === 0 ? (
        <p className="text-sm text-content-muted">
          There are no scored windows for this day and duration.
        </p>
      ) : (
        <ol className="grid min-w-0 gap-3 md:grid-cols-3">
          {windows.map((window) => (
            <li
              key={window.start}
              className="grid min-w-0 content-start gap-2 rounded-xl border p-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-semibold">{formatTimeRange(window.start, window.end)}</h3>
                <span className="text-sm font-semibold tabular-nums">{window.score}/100</span>
              </div>
              <div>
                <SuitabilityBadge label={window.label} />
              </div>
              {window.reasons.length > 0 && (
                <ul className="grid gap-1 text-xs text-content-muted">
                  {window.reasons.map((reason) => (
                    <li key={reason.kind + reason.text}>{reason.text}</li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
