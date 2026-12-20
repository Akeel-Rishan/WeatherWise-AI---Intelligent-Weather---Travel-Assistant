'use client';
import Link from 'next/link';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { askHref, toPlannerLocation } from '@/components/compare/compare-actions';
import { toComparisonPlace } from '@/lib/compare/presets';
import { comparisonHref } from '@/lib/compare/search-params';
import { buildPlannerParams } from '@/lib/planner/search-params';
import { formatTimeRange } from '@/lib/planner/format';
import { useLocationStore } from '@/stores/location-store';
import type { TripPlan } from '@/types/trip';

function activitiesHref(plan: TripPlan, highlight?: TripPlan['highlights'][number]) {
  return (
    '/travel-planner?' +
    buildPlannerParams({
      location: toPlannerLocation(plan.destination),
      activity: highlight?.activityId ?? plan.trip.activities[0]?.id,
      date: highlight?.date ?? plan.trip.startDate,
    })
  );
}
export function HighlightsStrip({ plan }: { plan: TripPlan }) {
  if (!plan.highlights.length) return null;
  return (
    <section
      aria-label="Trip activity highlights"
      className="space-y-3 rounded-2xl border bg-card p-4"
    >
      <h2 className="text-lg font-semibold">Activity highlights</h2>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {plan.highlights.map((highlight) => (
          <div
            key={highlight.activityId}
            className="min-w-0 space-y-1 rounded-xl border p-3 text-sm"
          >
            <h3 className="font-medium">Best day for {highlight.activity.toLowerCase()}</h3>
            <p>
              {highlight.weekday} · {formatTimeRange(highlight.start, highlight.end)}
            </p>
            <p className="text-content-muted">
              {highlight.score}/100 · {highlight.labelText}
            </p>
            <Link
              className="inline-flex min-h-11 items-center rounded font-semibold text-brand-text underline underline-offset-2"
              href={activitiesHref(plan, highlight)}
            >
              See hourly plan<span className="sr-only"> for {highlight.activity}</span>
            </Link>
          </div>
        ))}
      </div>
    </section>
  );
}
export function TripActions({ plan }: { plan: TripPlan }) {
  const place = toPlannerLocation(plan.destination),
    activity = plan.trip.activities[0]?.id ?? 'sightseeing';
  const { startDate, endDate } = plan.trip;
  const question =
    'What should I pack for a ' +
    plan.trip.tripType.label.toLowerCase() +
    ' trip to ' +
    place.name +
    ' from ' +
    startDate +
    ' to ' +
    endDate +
    '?';
  return (
    <div className="trip-print-hide flex flex-wrap gap-2">
      <Button asChild variant="outline" className="min-h-11 whitespace-normal">
        <Link href={askHref(question)}>Ask the assistant about this plan</Link>
      </Button>
      <Button asChild variant="outline" className="min-h-11 whitespace-normal">
        <Link
          href={comparisonHref({
            destinations: [toComparisonPlace(place)],
            activity,
            startDate,
            endDate,
          })}
        >
          Compare with another destination
        </Link>
      </Button>
      <Button asChild variant="outline" className="min-h-11 whitespace-normal">
        <Link href={activitiesHref(plan, plan.highlights[0])}>Plan activities for a day</Link>
      </Button>
      <Button
        variant="ghost"
        className="min-h-11"
        onClick={() => {
          useLocationStore.getState().selectLocation(place);
          toast.success('Location set to ' + place.name);
        }}
      >
        Set as my location
      </Button>
    </div>
  );
}
