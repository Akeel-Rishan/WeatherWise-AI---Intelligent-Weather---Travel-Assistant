import { Button } from '@/components/ui/button';
import { SuitabilityBadge } from '@/components/planner/score-gauge';
import { getCountryFlagEmoji } from '@/lib/format-location';
import type { Comparison, Destination } from '@/types/compare';
import { CompareActions } from './compare-actions';
import { HazardsStrip } from './hazards-strip';

export function PlaceHeading({ place }: { place: Destination }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-2">
      <span
        className="compare-index"
        data-compare-index={place.index}
        aria-label={'Destination ' + (place.index + 1)}
      >
        {place.index + 1}
      </span>
      <span className="min-w-0 wrap-anywhere">
        {getCountryFlagEmoji(place.countryCode)} {place.name}
        {place.rank && (
          <span className="block text-xs font-normal text-content-muted">Rank {place.rank}</span>
        )}
      </span>
    </span>
  );
}
export function RankingList({ data, onRetry }: { data: Comparison; onRetry?: () => void }) {
  return (
    <section
      aria-label="Destination ranking"
      className="grid min-w-0 gap-3 rounded-2xl border bg-card p-4 sm:p-5"
    >
      <h2 className="text-lg font-semibold">Destination ranking</h2>
      <ol className="space-y-2">
        {data.destinations.map((place) => (
          <li key={place.index} className="grid min-w-0 gap-2 rounded-xl border p-3">
            <div className="flex min-w-0 items-start justify-between gap-2">
              <div className="min-w-0">
                <PlaceHeading place={place} />
              </div>
              <CompareActions place={place} activity={data.activity} />
            </div>
            {place.status === 'ok' ? (
              <>
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="font-semibold tabular-nums">{place.tripScore}/100</span>
                  <SuitabilityBadge label={place.label} />
                  <span className="text-xs text-content-muted">Confidence {place.confidence}</span>
                  {place.bestDay && (
                    <span className="text-xs text-content-muted">
                      Best day {place.bestDay.weekday} {place.bestDay.date}
                    </span>
                  )}
                </div>
                <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    data-compare-index={place.index}
                    className="h-full rounded-full [background:var(--compare-color)]"
                    style={{ width: place.tripScore + '%' }}
                  />
                </div>
              </>
            ) : (
              <p className="text-sm text-content-muted">
                {place.status === 'unavailable' ? 'Weather data unavailable' : 'Not enough data'}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2">
              {place.stale && (
                <span title={place.fetchedAt ?? undefined} className="text-xs text-content-muted">
                  Saved data
                </span>
              )}
              {place.status === 'unavailable' && onRetry && (
                <Button type="button" onClick={onRetry} variant="outline" className="min-h-11">
                  Retry
                </Button>
              )}
            </div>
            <HazardsStrip destination={place} />
          </li>
        ))}
      </ol>
    </section>
  );
}
