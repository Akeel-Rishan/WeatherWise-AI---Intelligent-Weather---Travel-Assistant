'use client';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { z } from 'zod';
import { SectionErrorBoundary } from '@/components/feedback/section-error-boundary';
import { ErrorState } from '@/components/feedback/error-state';
import { useAnnounce } from '@/components/feedback/live-region';
import { useActivityCatalog } from '@/hooks/use-activity-catalog';
import { useCompareState } from '@/hooks/use-compare-state';
import { useDestinationCompare } from '@/hooks/use-destination-compare';
import { useDelayedLoading } from '@/hooks/use-delayed-loading';
import { useOnlineStatus } from '@/hooks/use-online-status';
import { addDestination, removeDestination, moveDestination } from '@/lib/compare/presets';
import { useTemperatureUnit } from '@/stores/settings-store';
import type { CompareRequest, Comparison, ComparePlace } from '@/types/compare';
import { ApiError } from '@/types/api';
import { CompareForm } from './compare-form';
import { ComparisonInquiry } from './compare-actions';
import { ComparisonTable } from './comparison-table';
import { CompareSkeleton } from './compare-skeleton';
import { CompareEmptyState } from './compare-empty-state';
import { DayMatrix } from './day-matrix';
import { DriversPanel } from './drivers-panel';
import { RankingList } from './ranking-list';
import { ScoreChart } from './score-chart';
import { WinnerCard, strengthText } from './winner-card';

const errorFields = z.array(
  z.object({
    path: z.string(),
    message: z.string(),
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
  }),
);
const errorDestinations = z.array(
  z.object({
    index: z.number(),
    name: z.string(),
    status: z.enum(['unavailable', 'insufficient_data']),
  }),
);
export function DestinationComparison() {
  const { state, update } = useCompareState();
  const unit = useTemperatureUnit(),
    online = useOnlineStatus(),
    announce = useAnnounce();
  const catalog = useActivityCatalog(),
    queryClient = useQueryClient();
  const activities = catalog.data?.activities ?? [];
  const active =
    activities.find((item) => item.id === state.activity) ??
    activities.find((item) => item.id === 'sightseeing');
  const ready = Boolean(
    state.destinations.length >= 2 && active && (state.when || (state.startDate && state.endDate)),
  );
  const request: CompareRequest | null =
    ready && active ? { ...state, activity: active.id, unit } : null;
  const result = useDestinationCompare(request, online);
  const loading = Boolean(request && online && result.isPending);
  const skeleton = useDelayedLoading(loading);
  const [message, setMessage] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const announced = useRef('');
  const errors =
    result.error instanceof ApiError && result.error.status === 400
      ? (errorFields.safeParse(result.error.details).data ?? [])
      : [];
  const invalidWindow = errors.find((issue) => issue.from && issue.to);
  const failed =
    result.error instanceof ApiError && result.error.status === 502
      ? errorDestinations.safeParse(result.error.details).data
      : undefined;
  const keys = state.destinations.map((d) => d.latitude.toFixed(4) + ':' + d.longitude.toFixed(4));
  const lastWindow = queryClient
    .getQueriesData<Comparison>({ queryKey: ['compare', 'result', keys] })
    .flatMap(([, data]) => (data ? [data.availableWindow] : []))
    .at(-1);
  const window =
    result.data?.availableWindow ??
    (invalidWindow?.from && invalidWindow.to
      ? { from: invalidWindow.from, to: invalidWindow.to }
      : lastWindow);
  const key = JSON.stringify([
    keys,
    state.activity,
    state.when,
    state.startDate,
    state.endDate,
    state.durationHours,
    unit,
  ]);
  const data = result.data;
  useEffect(() => {
    if (!data || announced.current === key) return;
    announced.current = key;
    heading.current?.focus({ preventScroll: true });
    const winner = data.winner,
      leader = data.destinations.find((d) => d.index === winner?.index);
    announce(
      winner && leader
        ? winner.strength === 'tie'
          ? 'Comparison ready. The top destinations are too close to call.'
          : 'Comparison ready. ' +
            winner.name +
            ' ranks first for ' +
            data.activity.label.toLowerCase() +
            ' ' +
            data.range.label +
            ', ' +
            leader.tripScore +
            ' out of 100. ' +
            strengthText[winner.strength] +
            '.'
        : 'Comparison ready. Not enough destinations to compare.',
    );
  }, [data, key, announce]);
  function onAdd(place: ComparePlace) {
    const next = addDestination(state.destinations, place);
    setMessage(next.reason);
    if (!next.reason) update({ destinations: next.destinations });
  }
  return (
    <div className="grid min-w-0 gap-4 sm:gap-5">
      <CompareForm
        state={{ ...state, activity: active?.id ?? state.activity }}
        activities={activities}
        window={window}
        message={message}
        errors={errors}
        onChange={(patch) => {
          setMessage(null);
          update(patch);
        }}
        onAdd={onAdd}
        onRemove={(index) => {
          setMessage(null);
          update({ destinations: removeDestination(state.destinations, index) });
        }}
        onMove={(index, direction) =>
          update({ destinations: moveDestination(state.destinations, index, direction) })
        }
      />
      {catalog.isError && !activities.length && (
        <ErrorState
          variant="compact"
          error={catalog.error}
          onRetry={() => void catalog.refetch()}
        />
      )}
      {!online && !data && (
        <p className="rounded-xl border bg-card p-4 text-sm text-content-muted">
          Comparison will be available when you’re back online.
        </p>
      )}
      {online && state.destinations.length < 2 && <CompareEmptyState />}
      {loading && <CompareSkeleton visible={skeleton} />}
      {online && result.isError && !errors.length && (
        <ErrorState
          variant={data ? 'banner' : 'card'}
          error={result.error}
          onRetry={() => void result.refetch()}
          isRetrying={result.isFetching}
          footer={
            failed?.length ? (
              <ul
                aria-label="Destinations without a score"
                className="list-disc space-y-1 pl-5 text-sm"
              >
                {failed.map((place) => (
                  <li key={place.index}>
                    {place.name} ·{' '}
                    {place.status === 'unavailable'
                      ? 'Weather data unavailable'
                      : 'No scored activity windows'}
                  </li>
                ))}
              </ul>
            ) : undefined
          }
        />
      )}
      {data && (
        <SectionErrorBoundary label="destination comparison" resetKey={key}>
          <div
            className={'grid min-w-0 gap-4 sm:gap-5 ' + (result.isFetching ? 'opacity-75' : '')}
            aria-busy={result.isFetching || undefined}
          >
            <WinnerCard data={data} heading={heading} />
            <div>
              <ComparisonInquiry data={data} />
            </div>
            <RankingList data={data} onRetry={() => void result.refetch()} />
            <ComparisonTable data={data} />
            <DayMatrix data={data} />
            <ScoreChart data={data} />
            <DriversPanel data={data} />
          </div>
        </SectionErrorBoundary>
      )}
    </div>
  );
}
