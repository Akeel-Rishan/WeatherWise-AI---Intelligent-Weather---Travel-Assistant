'use client';

import { useEffect, useRef, useState } from 'react';

import { ErrorState } from '@/components/feedback/error-state';
import { useAnnounce } from '@/components/feedback/live-region';
import { SectionErrorBoundary } from '@/components/feedback/section-error-boundary';
import { StaleDataBanner } from '@/components/feedback/stale-data-banner';
import { useDelayedLoading } from '@/hooks/use-delayed-loading';
import { useHistoryDesktop } from '@/hooks/use-history-desktop';
import { useHistoryListState } from '@/hooks/use-history-list-state';
import { useOnlineStatus } from '@/hooks/use-online-status';
import { useSavedRecords } from '@/hooks/use-saved-records';
import { errorView, isAborted } from '@/lib/errors';
import {
  countActiveFilters,
  emptyFilters,
  listHref,
  type ListParams,
} from '@/lib/history/list-params';
import { cn } from '@/lib/utils';
import type { SavedRecordSummary } from '@/types/history';

import { DeleteRecordDialog } from './delete-record-dialog';
import { EditRecordDialog } from './edit-record-dialog';
import { ListEmptyState } from './list-empty-state';
import { ListSkeleton } from './list-skeleton';
import { ListToolbar } from './list-toolbar';
import { PaginationControls } from './pagination-controls';
import { RecordCard } from './record-card';
import type { OpenRecordDialog } from './record-row-actions';
import { RecordsTable } from './records-table';
import { savedStack } from './saved-layout';

export function SavedRecordsPage() {
  const { params, change, searchValue, setSearch } = useHistoryListState();
  const query = useSavedRecords(params);
  const desktop = useHistoryDesktop();
  const online = useOnlineStatus();
  const announce = useAnnounce();
  const heading = useRef<HTMLHeadingElement>(null);
  const settled = useRef<{ key: string; page: number; group: string } | null>(null);
  const redirected = useRef('');
  const [dialog, setDialog] = useState<{
    record: SavedRecordSummary;
    mode: 'edit' | 'delete';
    trigger: HTMLButtonElement | null;
  }>();
  const deleted = useRef(false);
  const data = query.visibleData;
  const failure = query.isError && !isAborted(query.error) ? query.error : null;
  const loading = online && !data && !failure && query.isPending;
  const showSkeleton = useDelayedLoading(loading);
  const active = countActiveFilters(params);
  const key = listHref(params);
  const pageGroup = listHref({ ...params, page: 1 });
  const { redirectToPage } = query;

  useEffect(() => {
    const correction = `${key}:${redirectToPage}`;
    if (redirectToPage && redirected.current !== correction) {
      redirected.current = correction;
      change({ page: redirectToPage }, 'correct');
    }
    if (!redirectToPage) redirected.current = '';
  }, [change, key, redirectToPage]);

  useEffect(() => {
    if (
      !data ||
      query.isFetching ||
      query.isPlaceholderData ||
      failure ||
      redirectToPage ||
      !online
    )
      return;
    const old = settled.current;
    if (old?.key === key) return;
    const pageChanged = Boolean(old && old.group === pageGroup && old.page !== params.page);
    settled.current = { key, page: params.page, group: pageGroup };
    const { totalItems, totalPages } = data.pagination;
    if (pageChanged && totalPages > 0) {
      announce(`Page ${params.page} of ${totalPages}`);
      heading.current?.focus({ preventScroll: true });
      heading.current?.scrollIntoView?.({ block: 'start' });
    } else {
      announce(
        totalItems
          ? `${totalItems} ${totalItems === 1 ? 'record' : 'records'} found`
          : 'No records found',
      );
    }
  }, [
    announce,
    data,
    failure,
    key,
    online,
    pageGroup,
    params,
    query.isFetching,
    query.isPlaceholderData,
    redirectToPage,
  ]);

  function sort(field: ListParams['sortBy']) {
    change({
      sortBy: field,
      order: params.sortBy === field && params.order === 'desc' ? 'asc' : 'desc',
    });
  }
  const clear = () => change(emptyFilters);
  const retry = () => void query.refetch();
  const close = () => setDialog(undefined);
  const openDialog: OpenRecordDialog = (record, mode, trigger) => {
    deleted.current = false;
    setDialog({ record, mode, trigger });
  };
  const restore = () => {
    if (!deleted.current && dialog?.trigger?.isConnected)
      dialog.trigger.focus({ preventScroll: true });
    else heading.current?.focus({ preventScroll: true });
  };

  return (
    <section className={savedStack} aria-labelledby="saved-records-heading">
      <h2
        ref={heading}
        id="saved-records-heading"
        tabIndex={-1}
        className="scroll-mt-24 rounded-sm text-xl font-semibold tracking-tight outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        Saved records
      </h2>
      <ListToolbar
        params={params}
        search={searchValue}
        onSearch={setSearch}
        onChange={change}
        count={data?.pagination.totalItems}
        exportUpdating={query.isPlaceholderData || !query.data}
      />
      {!online && !data && (
        <ErrorState
          error={errorView('offline', {
            title: 'No saved records loaded on this device',
            message: 'Saved records will load when your connection returns.',
          })}
          variant="card"
        />
      )}
      {Boolean(failure) &&
        online &&
        (data ? (
          <StaleDataBanner error={failure} onRetry={retry} isRetrying={query.isFetching} />
        ) : (
          <ErrorState
            error={failure}
            variant="card"
            onRetry={retry}
            isRetrying={query.isFetching}
            secondaryAction={active ? { label: 'Clear filters', onClick: clear } : undefined}
          />
        ))}
      {online && (loading || showSkeleton) && (
        <ListSkeleton visible={showSkeleton} count={params.pageSize} />
      )}
      {!showSkeleton &&
        data &&
        (data.items.length ? (
          <div
            className={cn(
              savedStack,
              (query.isPlaceholderData || query.isFetching) &&
                'opacity-65 motion-safe:transition-opacity',
            )}
            aria-busy={query.isFetching || undefined}
          >
            <SectionErrorBoundary label="saved weather records" resetKey={key} onReset={retry}>
              {desktop ? (
                <RecordsTable
                  records={data.items}
                  sort={params}
                  onSort={sort}
                  onDialog={openDialog}
                />
              ) : (
                <ul className="grid min-w-0 gap-3" aria-label="Saved weather records">
                  {data.items.map((record) => (
                    <li key={record.id} className="min-w-0">
                      <RecordCard record={record} onDialog={openDialog} />
                    </li>
                  ))}
                </ul>
              )}
            </SectionErrorBoundary>
            <PaginationControls
              pagination={data.pagination}
              busy={query.isPlaceholderData || Boolean(failure && !query.data)}
              onPage={(page) => change({ page }, 'page')}
              onPageSize={(pageSize) => change({ pageSize })}
            />
          </div>
        ) : (
          !redirectToPage &&
          !query.isPlaceholderData &&
          !failure && <ListEmptyState filtered={active > 0} onClear={clear} />
        ))}
      {dialog?.mode === 'edit' && (
        <EditRecordDialog record={dialog.record} onClose={close} onRestore={restore} />
      )}
      {dialog?.mode === 'delete' && (
        <DeleteRecordDialog
          record={dialog.record}
          onClose={close}
          onRestore={restore}
          onDeleted={() => {
            deleted.current = true;
            close();
          }}
        />
      )}
    </section>
  );
}
