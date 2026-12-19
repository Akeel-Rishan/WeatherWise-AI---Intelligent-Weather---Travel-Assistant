'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { z } from 'zod';

import { ErrorState } from '@/components/feedback/error-state';
import { useAnnounce } from '@/components/feedback/live-region';
import { SectionErrorBoundary } from '@/components/feedback/section-error-boundary';
import { StaleDataBanner } from '@/components/feedback/stale-data-banner';
import { useDelayedLoading } from '@/hooks/use-delayed-loading';
import { useExplorerState } from '@/hooks/use-explorer-state';
import { useHistoricalWeather } from '@/hooks/use-historical-weather';
import { useOnlineStatus } from '@/hooks/use-online-status';
import { unitSymbols } from '@/lib/default-unit';
import { errorView, isAborted, normalizeError } from '@/lib/errors';
import { daysBetweenInclusive } from '@/lib/historical/date-range';
import { buildExplorerParams, type ExplorerSearch } from '@/lib/historical/search-params';
import { mayRefetchWeather } from '@/lib/query-client';
import { ApiError } from '@/types/api';

import { explorerFields, type ExplorerErrors } from './date-range-fields';
import { ExplorerEmptyState } from './explorer-empty-state';
import { ExplorerForm } from './explorer-form';
import { ExplorerResults } from './explorer-results';
import { ExplorerSkeleton } from './explorer-skeleton';
import { resultsStack } from './history-layout';

const detailsSchema = z.array(z.object({ path: z.string(), message: z.string() }));

function getFieldErrors(error: unknown) {
  const fields: ExplorerErrors = {};
  if (!(error instanceof ApiError) || error.status !== 400) return { fields, unmapped: true };
  const details = detailsSchema.safeParse(error.details);
  if (!details.success || !details.data.length) return { fields, unmapped: true };
  let unmapped = false;
  for (const issue of details.data) {
    if (issue.path === 'startDate' || issue.path === 'endDate' || issue.path === 'unit')
      fields[issue.path] ??= issue.message;
    else if (issue.path === 'lat' || issue.path === 'lon') fields.location ??= issue.message;
    else unmapped = true;
  }
  return { fields, unmapped };
}

export function ExplorerPage() {
  const explorer = useExplorerState();
  const query = useHistoricalWeather(explorer.submitted);
  const online = useOnlineStatus();
  const announce = useAnnounce();
  const lastAnnounced = useRef('');
  const focusRetry = useRef<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [retryError, setRetryError] = useState<{ key: string; error: Error }>();
  const failure =
    query.isError && !isAborted(query.error)
      ? query.error
      : retryError?.key === explorer.urlKey && query.isFetching
        ? retryError.error
        : null;
  const { fields, unmapped } = useMemo(() => getFieldErrors(failure), [failure]);
  const data = query.data;
  const location = explorer.submitted?.location;
  const isLoading = Boolean(location && online && !data && !failure && !isAborted(query.error));
  const showSkeleton = useDelayedLoading(isLoading);
  const updating = Boolean(data && query.isFetching);
  const matchingDraft =
    explorer.submitted &&
    explorer.draft.location &&
    buildExplorerParams(explorer.submitted).toString() ===
      buildExplorerParams({
        ...explorer.draft,
        location: explorer.draft.location,
      }).toString();

  useEffect(() => {
    if (!data || !location || query.isPlaceholderData || query.mismatchedUnit || showSkeleton)
      return;
    const key = `${explorer.urlKey}:${data.unit}`;
    if (lastAnnounced.current !== key) {
      lastAnnounced.current = key;
      announce(
        `Weather history loaded for ${location.name}, ${data.range.days} ${data.range.days === 1 ? 'day' : 'days'}`,
      );
    }
    if (
      focusRetry.current === explorer.urlKey &&
      !query.isFetching &&
      !query.isError &&
      heading.current
    ) {
      focusRetry.current = null;
      heading.current.focus({ preventScroll: true });
    }
  }, [
    announce,
    data,
    explorer.urlKey,
    location,
    query.isError,
    query.isFetching,
    query.isPlaceholderData,
    query.mismatchedUnit,
    showSkeleton,
  ]);

  useEffect(() => {
    if (!failure || !online || data) return;
    const key = `error:${explorer.urlKey}:${failure.message}`;
    if (lastAnnounced.current === key) return;
    lastAnnounced.current = key;
    announce(Object.values(fields).filter(Boolean).join('. ') || normalizeError(failure).title);
  }, [announce, data, explorer.urlKey, failure, fields, online]);

  function run(search: ExplorerSearch) {
    if (!explorer.submit(search) && mayRefetchWeather(failure))
      void query.refetch({ cancelRefetch: false });
  }

  function retry() {
    focusRetry.current = explorer.urlKey;
    const held = failure ? { key: explorer.urlKey, error: failure } : undefined;
    setRetryError(held);
    void query
      .refetch({ cancelRefetch: false })
      .finally(() => setRetryError((current) => (current === held ? undefined : current)));
  }

  const rows = explorer.submitted
    ? daysBetweenInclusive(explorer.submitted.startDate, explorer.submitted.endDate)
    : 15;

  return (
    <div className={resultsStack}>
      <ExplorerForm
        urlKey={explorer.urlKey}
        draft={explorer.draft}
        busy={query.isFetching && (!data || query.isPlaceholderData)}
        online={online}
        unit={data?.units.temperature ?? unitSymbols[query.unit]}
        serverErrors={matchingDraft ? fields : undefined}
        onDraft={explorer.setDraft}
        onSubmit={run}
        onReset={explorer.reset}
      />
      {(isLoading || showSkeleton) && <ExplorerSkeleton visible={showSkeleton} rows={rows} />}
      {!explorer.submitted && <ExplorerEmptyState />}
      {!online && explorer.submitted && !data && (
        <ErrorState
          variant="card"
          error={errorView('offline', {
            title: 'No saved readings for this search',
            message: 'Weather history will load when your connection returns.',
          })}
        />
      )}
      {failure && !data && online && (unmapped || !matchingDraft) && (
        <ErrorState
          variant="card"
          error={failure}
          onRetry={retry}
          isRetrying={query.isFetching}
          secondaryAction={{
            label: 'Change search',
            onClick: () => document.getElementById(explorerFields.location)?.focus(),
          }}
        />
      )}
      {!showSkeleton && data && location && (
        <>
          {failure && online && (
            <StaleDataBanner error={failure} onRetry={retry} isRetrying={query.isFetching} />
          )}
          <SectionErrorBoundary label="weather history" resetKey={explorer.urlKey} onReset={retry}>
            <ExplorerResults
              result={data}
              location={location}
              headingRef={heading}
              updating={updating}
              saveDisabled={query.isPlaceholderData || query.mismatchedUnit || updating}
              exportDisabled={query.isPlaceholderData}
              hideStaleBadge={Boolean(failure) || !online}
            />
          </SectionErrorBoundary>
        </>
      )}
    </div>
  );
}
