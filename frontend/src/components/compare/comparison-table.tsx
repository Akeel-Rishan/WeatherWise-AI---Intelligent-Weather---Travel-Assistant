import type { Comparison } from '@/types/compare';
import { PlaceHeading } from './ranking-list';
import { DestinationCard, MetricCell } from './destination-card';
export function ComparisonTable({ data }: { data: Comparison }) {
  return (
    <section
      aria-label="Comparison by metric"
      className="grid min-w-0 gap-3 rounded-2xl border bg-card p-4 sm:p-5"
    >
      <h2 className="text-lg font-semibold">Compare weather and suitability</h2>
      <div
        className="relative hidden overflow-x-auto md:block"
        tabIndex={0}
        role="region"
        aria-label="Scrollable weather comparison"
      >
        <table className="w-full border-separate border-spacing-0 text-sm">
          <caption className="sr-only">Weather metrics by destination</caption>
          <thead>
            <tr>
              <th
                scope="col"
                className="sticky left-0 z-10 min-w-36 border-b bg-card p-2 text-left"
              >
                Parameter
              </th>
              {data.destinations.map((place) => (
                <th scope="col" key={place.index} className="min-w-33 border-b p-2 text-left">
                  <PlaceHeading place={place} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.rows.map((row) => (
              <tr key={row.id} className={row.kind === 'score' ? 'bg-muted/45 font-semibold' : ''}>
                <th scope="row" className="sticky left-0 z-10 border-b bg-card p-2 text-left">
                  {row.label}
                </th>
                {data.destinations.map((place) => (
                  <td className="border-b p-2 align-top" key={place.index}>
                    <MetricCell row={row} place={place} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="space-y-3 md:hidden">
        {data.destinations.map((place) => (
          <DestinationCard key={place.index} rows={data.rows} place={place} />
        ))}
      </div>
    </section>
  );
}
