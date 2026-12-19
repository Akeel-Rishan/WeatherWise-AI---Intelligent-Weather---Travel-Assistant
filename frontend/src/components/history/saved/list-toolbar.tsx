'use client';

import { Plus, Search, X } from 'lucide-react';
import Link from 'next/link';
import { useRef } from 'react';

import { ListExportMenu } from '@/components/export/list-export-menu';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { unitSymbol } from '@/lib/history/format-record';
import {
  countActiveFilters,
  emptyFilters,
  filterKeys,
  sortOptions,
  type ListParams,
} from '@/lib/history/list-params';
import { formatShortDate } from '@/lib/local-time';

import { FiltersPanel } from './filters-panel';
import { nativeSelect } from './saved-layout';

export function ListToolbar({
  params,
  search,
  onSearch,
  onChange,
  count,
  exportUpdating,
}: {
  params: ListParams;
  search: string;
  onSearch: (value: string) => void;
  onChange: (patch: Partial<ListParams>) => void;
  count?: number;
  exportUpdating?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const active = countActiveFilters(params);
  const labels = {
    q: `Search: ${params.q}`,
    unit: params.unit ? unitSymbol(params.unit) : '',
    dateFrom: params.dateFrom
      ? `From ${formatShortDate(params.dateFrom)} ${params.dateFrom.slice(0, 4)}`
      : '',
    dateTo: params.dateTo
      ? `To ${formatShortDate(params.dateTo)} ${params.dateTo.slice(0, 4)}`
      : '',
  };

  function clearSearch() {
    onChange({ q: '' });
    input.current?.focus();
  }

  return (
    <Card className="min-w-0 gap-3 rounded-2xl p-3.5 sm:p-4">
      <div className="flex min-w-0 flex-wrap items-center gap-2.5">
        <div className="relative w-full min-w-0 sm:w-auto sm:min-w-48 sm:flex-1">
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-content-muted"
          />
          <Input
            ref={input}
            type="text"
            aria-label="Search by place or notes"
            placeholder="Search by place or notes"
            value={search}
            maxLength={100}
            className="h-11 rounded-lg bg-background pr-12 pl-9 text-base sm:text-sm"
            onChange={(e) => onSearch(e.currentTarget.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && search) {
                e.preventDefault();
                clearSearch();
              }
            }}
          />
          {search && (
            <Button
              type="button"
              size="icon"
              variant="ghost"
              aria-label="Clear search"
              onClick={clearSearch}
              className="absolute inset-y-0 right-0 size-11"
            >
              <X aria-hidden />
            </Button>
          )}
        </div>
        <FiltersPanel
          value={params}
          count={active}
          onApply={onChange}
          onClear={() => onChange(emptyFilters)}
        />
        <label className="min-w-0">
          <span className="sr-only">Sort records</span>
          <select
            className={nativeSelect}
            value={`${params.sortBy}:${params.order}`}
            onChange={(event) => {
              const [sortBy, order] = event.currentTarget.value.split(':') as [
                ListParams['sortBy'],
                ListParams['order'],
              ];
              onChange({ sortBy, order });
            }}
          >
            {Object.entries(sortOptions).flatMap(([value, label]) => [
              <option key={`${value}:desc`} value={`${value}:desc`}>
                {label} ↓
              </option>,
              <option key={`${value}:asc`} value={`${value}:asc`}>
                {label} ↑
              </option>,
            ])}
          </select>
        </label>
        <ListExportMenu params={params} count={count} updating={exportUpdating} />
        <Button asChild className="min-h-11">
          <Link href="/history">
            <Plus aria-hidden />
            New search
          </Link>
        </Button>
      </div>
      {active > 0 && (
        <ul className="flex min-w-0 flex-wrap gap-1.5" aria-label="Active filters">
          {filterKeys
            .filter((key) => params[key])
            .map((key) => (
              <li key={key} className="max-w-full">
                <Button
                  type="button"
                  variant="secondary"
                  className="min-h-10 max-w-full"
                  aria-label={`Remove ${labels[key]} filter`}
                  onClick={() => onChange({ [key]: '' })}
                >
                  <span className="truncate">{labels[key]}</span>
                  <X aria-hidden />
                </Button>
              </li>
            ))}
        </ul>
      )}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-content-muted">
        <span className="font-semibold text-foreground">
          {count === undefined
            ? 'Saved weather'
            : active
              ? `${count} ${count === 1 ? 'match' : 'matches'}`
              : `${count} ${count === 1 ? 'record' : 'records'}`}
        </span>
        <span>Saved records keep the unit they were saved in.</span>
      </div>
    </Card>
  );
}
