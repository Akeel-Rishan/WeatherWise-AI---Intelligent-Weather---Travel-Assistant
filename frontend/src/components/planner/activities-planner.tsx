'use client';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { ErrorState } from '@/components/feedback/error-state';
import { useAnnounce } from '@/components/feedback/live-region';
import { SectionErrorBoundary } from '@/components/feedback/section-error-boundary';
import { useActivityCatalog } from '@/hooks/use-activity-catalog';
import { useActivityPlan } from '@/hooks/use-activity-plan';
import { useDelayedLoading } from '@/hooks/use-delayed-loading';
import { useOnlineStatus } from '@/hooks/use-online-status';
import { usePlannerState } from '@/hooks/use-planner-state';
import { activityKeys } from '@/lib/query-keys';
import { roundCoordinate } from '@/lib/format-location';
import { formatDay, formatHour } from '@/lib/planner/format';
import { suitability } from '@/lib/planner/labels';
import { useSelectedLocation, useLocationStore } from '@/stores/location-store';
import { useTemperatureUnit } from '@/stores/settings-store';
import type { ActivityPlan } from '@/types/activities';
import { ApiError } from '@/types/api';
import { BlocksTable } from './blocks-table';
import { bestDay } from './day-picker';
import { HourlyScoreChart } from './hourly-score-chart';
import { PlannerEmptyState } from './planner-empty-state';
import { PlannerForm } from './planner-form';
import { PlanSummaryCard } from './plan-summary-card';
import { PlannerSkeleton } from './planner-skeleton';
import { ScoreExplainer } from './score-explainer';
import { WindowsList } from './windows-list';

export function ActivitiesPlanner() {
  const { state, update, reset } = usePlannerState();
  const [interactive, setInteractive] = useState(false);
  const { location, date, durationHours } = state;
  const online = useOnlineStatus();
  const unit = useTemperatureUnit();
  const selected = useSelectedLocation();
  const selectLocation = useLocationStore((store) => store.selectLocation);
  const client = useQueryClient();
  const catalog = useActivityCatalog();
  const items = catalog.data?.activities ?? [];
  const activity = items.find((item) => item.id === state.activity)?.id;
  const params =
    location && activity
      ? { lat: location.latitude, lon: location.longitude, activity, date, durationHours, unit }
      : null;
  const result = useActivityPlan(params, online);
  const inFlight = Boolean(params && online && result.isPending);
  const skeleton = useDelayedLoading(inFlight);
  const announce = useAnnounce();
  const heading = useRef<HTMLHeadingElement>(null);
  const lastAnnouncement = useRef('');
  const dateError =
    result.error instanceof ApiError &&
    result.error.status === 400 &&
    result.error.message.startsWith('Date must')
      ? result.error.message
      : undefined;
  const previous =
    result.isError && params
      ? client
          .getQueriesData<ActivityPlan>({
            queryKey: activityKeys
              .plan(
                roundCoordinate(params.lat),
                roundCoordinate(params.lon),
                params.activity,
                'default',
                'default',
                params.unit,
              )
              .slice(0, 6),
          })
          .find(([, value]) => value)?.[1]
      : undefined;
  const plan = result.data ?? previous;
  const settled = result.data && !result.isPlaceholderData ? result.data : undefined;

  useEffect(() => {
    if (!settled || !location) return;
    const key = [
      settled.location.latitude,
      settled.location.longitude,
      settled.activity.id,
      settled.date,
      settled.activity.durationHours,
      settled.unit,
    ].join('|');
    if (lastAnnouncement.current === key) return;
    lastAnnouncement.current = key;
    if (interactive) heading.current?.focus({ preventScroll: true });
    const best = settled.summary.bestWindow;
    const description = best
      ? 'best time ' +
        formatHour(best.start) +
        ' to ' +
        formatHour(best.end) +
        ', ' +
        best.score +
        ' out of 100, ' +
        suitability[best.label].text.toLowerCase()
      : settled.summary.noWindowReason;
    announce(
      settled.activity.label +
        ' in ' +
        location.name +
        ' ' +
        formatDay(settled.relativeLabel, settled.weekday).toLowerCase() +
        ': ' +
        description +
        '.',
    );
  }, [announce, interactive, location, settled]);

  const activeGlobal = Boolean(
    location &&
    selected &&
    roundCoordinate(location.latitude) === roundCoordinate(selected.latitude) &&
    roundCoordinate(location.longitude) === roundCoordinate(selected.longitude),
  );
  const nextDay = bestDay(plan?.outlook)?.date;
  function change(changes: Parameters<typeof update>[0]) {
    setInteractive(true);
    update(changes);
  }

  return (
    <div className="grid min-w-0 gap-4 sm:gap-5">
      {catalog.isError && !items.length && online && (
        <ErrorState
          variant="compact"
          error={catalog.error}
          onRetry={() => void catalog.refetch()}
        />
      )}
      <PlannerForm
        state={{ ...state, activity }}
        items={items}
        plan={plan}
        onUpdate={change}
        onReset={reset}
        loading={catalog.isLoading || result.isFetching}
        dateError={dateError}
      />
      {!online && !plan && (
        <p className="rounded-xl border bg-card p-4 text-sm text-content-muted">
          Activity plans will be available when you’re back online.
        </p>
      )}
      {online && !params && !catalog.isLoading && (
        <PlannerEmptyState location={Boolean(location)} activity={Boolean(activity)} />
      )}
      {inFlight && <PlannerSkeleton visible={skeleton} />}
      {result.isError && !dateError && online && (
        <ErrorState
          variant={plan ? 'banner' : 'compact'}
          error={result.error}
          onRetry={() => void result.refetch()}
          isRetrying={result.isFetching}
        />
      )}
      {location && plan && (
        <div
          aria-busy={result.isPlaceholderData || undefined}
          className={
            'grid min-w-0 gap-4 sm:gap-5 ' + (result.isPlaceholderData ? 'opacity-65' : '')
          }
        >
          <SectionErrorBoundary label="activity plan" resetKey={plan.activity.id + plan.date}>
            <PlanSummaryCard
              plan={plan}
              location={location}
              headingRef={heading}
              isGlobal={activeGlobal}
              onSetGlobal={() => selectLocation(location)}
              onJump={
                nextDay && nextDay !== plan.date ? () => change({ date: nextDay }) : undefined
              }
            />
            <BlocksTable blocks={plan.blocks} best={plan.summary.bestWindow} />
            <HourlyScoreChart plan={plan} />
            <WindowsList windows={plan.windows} />
            <ScoreExplainer plan={plan} />
          </SectionErrorBoundary>
        </div>
      )}
    </div>
  );
}
