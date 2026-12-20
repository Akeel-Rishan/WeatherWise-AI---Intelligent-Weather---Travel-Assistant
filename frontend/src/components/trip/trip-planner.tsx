'use client';
import { useEffect, useRef } from 'react';
import { z } from 'zod';
import { ErrorState } from '@/components/feedback/error-state';
import { SectionErrorBoundary } from '@/components/feedback/section-error-boundary';
import { useAnnounce } from '@/components/feedback/live-region';
import { SavedDataBadge } from '@/components/weather/last-updated';
import { useActivityCatalog } from '@/hooks/use-activity-catalog';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { useDelayedLoading } from '@/hooks/use-delayed-loading';
import { useOnlineStatus } from '@/hooks/use-online-status';
import { useTravelWindow } from '@/hooks/use-travel-window';
import { useTripOverview } from '@/hooks/use-trip-overview';
import { useTripPlan } from '@/hooks/use-trip-plan';
import { useTripState } from '@/hooks/use-trip-state';
import { tripSignature, packingSignature } from '@/lib/trip/search-params';
import { useTemperatureUnit } from '@/stores/settings-store';
import { ApiError } from '@/types/api';
import type { TripRequest } from '@/types/trip';
import { DayPlanTable } from './day-plan-table';
import { PackingChecklist } from './packing-checklist';
import { TripAdvice } from './trip-advice';
import { HighlightsStrip, TripActions } from './trip-actions';
import { tripDatesFor } from './trip-dates';
import { TripForm } from './trip-form';
import { TripOverviewCard } from './trip-overview-card';
import { TripSkeleton } from './trip-skeleton';

const tripIssues = z.array(z.object({ path: z.string(), message: z.string() }));

export function TripPlanner() {
  const { state, update } = useTripState();
  const unit = useTemperatureUnit(),
    online = useOnlineStatus(),
    announce = useAnnounce();
  const catalog = useActivityCatalog(),
    window = useTravelWindow(state.destination, online);
  const { start, days } = tripDatesFor(window.data, state);
  const request: TripRequest | null =
    state.destination && window.data && (state.when || start)
      ? {
          destination: state.destination,
          tripType: state.tripType,
          activities: state.activities,
          preferences: state.preferences,
          includeTravelDays: state.includeTravelDays,
          unit,
          ...(state.when ? { when: state.when } : { startDate: start, days }),
        }
      : null;
  const signature = request ? tripSignature(request) : '';
  const debounced = useDebouncedValue(signature, 400);
  const current = request && signature === debounced ? request : null;
  const plan = useTripPlan(current, online);
  const data = plan.data;
  const overview = useTripOverview(
    current,
    plan.isSuccess && !plan.isPlaceholderData && !plan.isFetching,
    online,
  );
  const loading = Boolean(
    online &&
    ((request && (!current || plan.isPending)) || (state.destination && window.isPending)),
  );
  const skeleton = useDelayedLoading(loading);
  const heading = useRef<HTMLHeadingElement>(null),
    announced = useRef('');
  useEffect(() => {
    if (!data || announced.current === signature) return;
    announced.current = signature;
    heading.current?.focus({ preventScroll: true });
    const mornings = data.days.filter((day) => day.slots.morning.mode === 'outdoor').length;
    announce(
      'Trip plan ready for ' +
        data.trip.days +
        (data.trip.days === 1 ? ' day. ' : ' days. ') +
        mornings +
        ' outdoor-friendly ' +
        (mornings === 1 ? 'morning.' : 'mornings.') +
        (data.rainPreparation.peakWeekday
          ? ' Peak rain chance ' +
            data.rainPreparation.peakChance +
            ' percent on ' +
            data.rainPreparation.peakWeekday +
            '.'
          : ''),
    );
  }, [data, signature, announce]);
  const validation =
    plan.error instanceof ApiError && plan.error.status === 400 ? plan.error : undefined;
  const issues = tripIssues.safeParse(validation?.details).data ?? [];
  return (
    <div className="grid min-w-0 gap-4 sm:gap-5">
      <div className="trip-print-hide min-w-0">
        <TripForm
          state={state}
          window={window.data}
          catalog={catalog.data?.activities ?? []}
          rangeLabel={data?.trip.label}
          issues={issues}
          update={update}
        />
      </div>
      {online && catalog.isError && !catalog.data && (
        <ErrorState
          variant="compact"
          error={catalog.error}
          onRetry={() => void catalog.refetch()}
        />
      )}
      {online && window.isError && !data && (
        <ErrorState variant="compact" error={window.error} onRetry={() => void window.refetch()} />
      )}
      {!online && !data && (
        <p className="rounded-xl border bg-card p-4 text-sm">
          Trip planning will be available when you’re back online.
        </p>
      )}
      {online && !state.destination && (
        <p className="rounded-xl border bg-card p-4 text-sm">
          Choose a destination to see a weather-aware itinerary and packing checklist.
        </p>
      )}
      {loading && <TripSkeleton visible={skeleton} />}
      {online && plan.isError && !issues.length && (
        <ErrorState
          error={plan.error}
          variant={data ? 'banner' : 'card'}
          onRetry={() => void plan.refetch()}
          isRetrying={plan.isFetching}
        />
      )}
      {data && (
        <SectionErrorBoundary label="trip plan" resetKey={signature}>
          <div id="trip-print-root" className="grid min-w-0 gap-4 sm:gap-5">
            <section className="space-y-3 rounded-2xl border bg-card p-4 sm:p-5">
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  ref={heading}
                  tabIndex={-1}
                  className="text-xl font-semibold focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Trip plan
                </h2>
                {data.meta.stale && (
                  <SavedDataBadge absolute="the latest available forecast update" />
                )}
              </div>
              <p className="wrap-anywhere font-medium">
                {data.destination.name} · {data.trip.label}
              </p>
              <p className="text-sm text-content-muted">
                {data.trip.tripType.label}
                {data.trip.activities.length
                  ? ' · ' + data.trip.activities.map((item) => item.label).join(', ')
                  : ''}
              </p>
              <TripActions plan={data} />
            </section>
            <TripOverviewCard
              data={overview.data}
              error={overview.error}
              onRetry={() => void overview.refetch()}
              online={online}
            />
            <DayPlanTable plan={data} />
            <HighlightsStrip plan={data} />
            <PackingChecklist key={packingSignature(data)} plan={data} />
            <TripAdvice plan={data} />
          </div>
        </SectionErrorBoundary>
      )}
    </div>
  );
}
