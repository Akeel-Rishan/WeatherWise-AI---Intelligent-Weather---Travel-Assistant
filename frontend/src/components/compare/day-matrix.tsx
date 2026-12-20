import { formatDay, formatTimeRange } from '@/lib/planner/format';
import type { Comparison } from '@/types/compare';
import { PlaceHeading } from './ranking-list';

export function DayMatrix({ data, compact = false }: { data: Comparison; compact?: boolean }) {
  return (
    <section
      aria-label="Daily comparison"
      className={compact ? 'min-w-0' : 'grid min-w-0 gap-3 rounded-2xl border bg-card p-4 sm:p-5'}
    >
      {!compact && <h2 className="text-lg font-semibold">Day-by-day suitability</h2>}
      <div
        className="relative overflow-x-auto"
        role="region"
        tabIndex={0}
        aria-label="Scrollable daily comparison"
      >
        <table className="w-full border-separate border-spacing-0 text-sm">
          <caption className="sr-only">Daily scores and best local activity windows</caption>
          <thead>
            <tr>
              <th
                scope="col"
                className="sticky left-0 z-10 min-w-28 border-b bg-card p-2 text-left"
              >
                Day
              </th>
              {data.destinations.map((place) => (
                <th scope="col" key={place.index} className="min-w-38 border-b p-2 text-left">
                  <PlaceHeading place={place} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.dayMatrix.map((day) => (
              <tr key={day.date}>
                <th scope="row" className="sticky left-0 z-10 border-b bg-card p-2 text-left">
                  <span>{formatDay(day.relativeLabel, day.weekday)}</span>
                  <span className="block text-xs font-normal text-content-muted">{day.date}</span>
                </th>
                {data.destinations.map((place) => {
                  const cell = day.cells.find((c) => c.destinationIndex === place.index);
                  if (!cell || cell.score === null)
                    return (
                      <td key={place.index} className="border-b p-2 text-xs text-content-muted">
                        — · {cell?.noWindowReason ?? 'Not enough data'}
                      </td>
                    );
                  return (
                    <td key={place.index} className="space-y-1 border-b p-2 align-top">
                      <p>
                        <strong>{cell.score}</strong> · {cell.labelText}
                      </p>
                      {cell.bestWindow && (
                        <p className="text-xs text-content-muted">
                          {formatTimeRange(cell.bestWindow.start, cell.bestWindow.end)}
                        </p>
                      )}
                      {day.bestIndexes.includes(place.index) && (
                        <span className="inline-block rounded-full border bg-accent px-2 text-xs">
                          Best
                        </span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
