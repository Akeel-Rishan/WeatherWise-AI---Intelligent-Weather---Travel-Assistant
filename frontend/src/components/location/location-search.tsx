'use client';

import { useQueryClient } from '@tanstack/react-query';
import { LoaderCircle, Search } from 'lucide-react';
import { type KeyboardEvent, useEffect, useId, useRef, useState } from 'react';
import { toast } from 'sonner';

import { Input } from '@/components/ui/input';
import { Kbd } from '@/components/ui/kbd';
import { ErrorState } from '@/components/feedback/error-state';
import { useAnnounce } from '@/components/feedback/live-region';
import { SectionErrorBoundary } from '@/components/feedback/section-error-boundary';
import { popularLocations } from '@/config/popular-locations';
import { useHydrated } from '@/hooks/use-hydrated';
import { useLocationSearch } from '@/hooks/use-location-search';
import { useOnlineStatus } from '@/hooks/use-online-status';
import { normalizeError } from '@/lib/errors';
import { topbarLocationSearchId } from '@/lib/focus-location-search';
import {
  locationToastName,
  looksLikeCoordinates,
  normalizeLocationQuery,
} from '@/lib/format-location';
import { cn } from '@/lib/utils';
import { useLocationStore, useRecentLocations } from '@/stores/location-store';
import { ApiError } from '@/types/api';
import type { Location } from '@/types/location';

import { GeolocateButton } from './geolocate-button';
import { LocationAttribution } from './location-attribution';
import { LocationEmptyState } from './location-empty-state';
import { LocationResultsList, type LocationSection } from './location-results-list';
import { LocationRowsSkeleton } from './location-search-skeleton';

type LocationSearchProps = {
  variant: 'topbar' | 'inline';
  onSelect?: (location: Location) => void;
  autoFocus?: boolean;
  placeholder?: string;
  showRecents?: boolean;
  showGeolocate?: boolean;
  commitToGlobal?: boolean;
  inputId?: string;
  describedBy?: string;
  invalid?: boolean;
};

export function LocationSearch(props: LocationSearchProps) {
  const client = useQueryClient();
  return (
    <SectionErrorBoundary
      label="location search"
      onReset={() => void client.invalidateQueries({ queryKey: ['locations'] })}
    >
      <LocationSearchPanel {...props} />
    </SectionErrorBoundary>
  );
}

function LocationSearchPanel({
  variant,
  onSelect,
  autoFocus = false,
  placeholder = 'Search city, postal code or coordinates…',
  showRecents = true,
  showGeolocate = false,
  commitToGlobal = true,
  inputId,
  describedBy,
  invalid: fieldInvalid,
}: LocationSearchProps) {
  const instance = useId();
  const listId = `${instance}-locations`;
  const helperId = `${instance}-coordinates`;
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [selectionPrompt, setSelectionPrompt] = useState(false);
  const [submittedQuery, setSubmittedQuery] = useState<string | null>(null);
  const hydrated = useHydrated(useLocationStore.persist);
  const recentLocations = useRecentLocations();
  const selectLocation = useLocationStore((state) => state.selectLocation);
  const removeRecent = useLocationStore((state) => state.removeRecent);
  const clearRecents = useLocationStore((state) => state.clearRecents);

  const query = normalizeLocationQuery(value);
  const coordinates = looksLikeCoordinates(query);
  const lookup = useLocationSearch(value, { enabled: open, submittedQuery });
  const online = useOnlineStatus();
  const announceStatus = useAnnounce();
  const [manualError, setManualError] = useState<{ query: string; error: Error } | null>(null);
  const error = lookup.error ?? (manualError?.query === query ? manualError.error : null);
  const shownError =
    open && query.length >= 2 && (!online || error) ? normalizeError(error, online) : null;
  const canSubmit = query.length >= 3 && !coordinates && submittedQuery !== query.toLowerCase();
  const showIdle = query.length === 0;
  const showRecent = showIdle && hydrated && showRecents && recentLocations.length > 0;
  const invalid = lookup.error instanceof ApiError && lookup.error.status === 400;
  const sections: LocationSection[] = [];
  if (showRecent) sections.push({ kind: 'recent', title: 'Recent', locations: recentLocations });
  if (showIdle)
    sections.push({ kind: 'popular', title: 'Popular destinations', locations: popularLocations });
  if (lookup.results.length)
    sections.push({ kind: 'results', title: 'Results', locations: lookup.results });
  const options = sections.flatMap(({ locations }) => locations);
  const activeId =
    open && !lookup.isPrevious && options[activeIndex]
      ? `${listId}-option-${activeIndex}`
      : undefined;
  const announcement = !open
    ? ''
    : shownError
      ? online
        ? `${shownError.title}. ${shownError.message}`
        : ''
      : lookup.isFetching
        ? 'Searching…'
        : selectionPrompt
          ? 'Select a location'
          : options.length
            ? `${options.length} ${showIdle ? 'locations' : options.length === 1 ? 'result' : 'results'} available`
            : lookup.isEmpty
              ? 'No results'
              : '';

  useEffect(() => {
    if (announcement) announceStatus(announcement);
  }, [announcement, announceStatus]);

  useEffect(() => {
    if (!open) return;
    function outside(event: PointerEvent) {
      if (event.target instanceof Node && !root.current?.contains(event.target)) {
        setOpen(false);
        setActiveIndex(-1);
        setSelectionPrompt(false);
      }
    }
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  useEffect(() => {
    if (variant !== 'topbar') return;
    function shortcut(event: globalThis.KeyboardEvent) {
      if (event.defaultPrevented || event.isComposing || event.altKey) return;
      const typing =
        event.target instanceof Element &&
        Boolean(
          event.target.closest(
            'input, textarea, select, [contenteditable]:not([contenteditable="false"])',
          ),
        );
      const slash = event.key === '/' && !typing && !event.ctrlKey && !event.metaKey;
      const command = event.key.toLowerCase() === 'k' && (event.ctrlKey || event.metaKey);
      if (slash || command) {
        event.preventDefault();
        input.current?.focus();
        setOpen(true);
      }
    }
    document.addEventListener('keydown', shortcut);
    return () => document.removeEventListener('keydown', shortcut);
  }, [variant]);

  useEffect(() => {
    if (activeId) document.getElementById(activeId)?.scrollIntoView?.({ block: 'nearest' });
  }, [activeId]);

  function clearActive() {
    setActiveIndex(-1);
    setSelectionPrompt(false);
  }

  function close() {
    setOpen(false);
    clearActive();
  }

  function resetAfterSelection(location: Location) {
    setValue('');
    setSubmittedQuery(null);
    close();
    if (window.matchMedia?.('(max-width: 639px)').matches) input.current?.blur();
    onSelect?.(location);
  }

  function choose(location: Location) {
    if (commitToGlobal) {
      selectLocation(location);
      toast.success(`Location set to ${locationToastName(location)}`);
    } else useLocationStore.getState().addRecent(location);
    resetAfterSelection(location);
  }

  function submitSearch() {
    input.current?.focus();
    setSubmittedQuery(query.toLowerCase());
    clearActive();
  }

  function retry() {
    const held = error ? { query, error } : null;
    if (held) setManualError(held);
    void lookup.retry().finally(() => {
      if (held) setManualError((current) => (current === held ? null : current));
    });
  }

  function onInputKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'Escape') {
      if (!open && !value) return;
      event.preventDefault();
      if (open) close();
      else {
        setValue('');
        setSubmittedQuery(null);
      }
      return;
    }

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      setOpen(true);
      const n = lookup.isPrevious ? 0 : options.length;
      if (n > 0) {
        const delta = event.key === 'ArrowDown' ? 1 : -1;
        setActiveIndex((index) =>
          index < 0 || index >= n ? (delta === 1 ? 0 : n - 1) : (index + delta + n) % n,
        );
      }
      setSelectionPrompt(false);
    } else if (
      open &&
      !lookup.isPrevious &&
      options.length > 0 &&
      (event.key === 'Home' || event.key === 'End')
    ) {
      event.preventDefault();
      setActiveIndex(event.key === 'Home' ? 0 : options.length - 1);
      setSelectionPrompt(false);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      setOpen(true);
      if (!open) return;
      if (lookup.isPrevious) {
        if (canSubmit && !options.length) submitSearch();
        return;
      }
      if (options[activeIndex]) choose(options[activeIndex]);
      else if (options.length === 1) choose(options[0]);
      else if (options.length > 1) {
        setActiveIndex(0);
        setSelectionPrompt(true);
      } else if ((lookup.isEmpty || lookup.isFetching) && canSubmit) submitSearch();
    }
  }

  return (
    <div
      ref={root}
      className="relative min-w-0"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) close();
      }}
      onKeyDown={(event) => {
        if (event.target !== input.current && open && event.key === 'Escape') {
          event.preventDefault();
          input.current?.focus();
          close();
        }
      }}
    >
      <div className="group relative">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-content-muted"
        />
        <Input
          ref={input}
          id={inputId ?? (variant === 'topbar' ? topbarLocationSearchId : undefined)}
          type="text"
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
          spellCheck={false}
          autoFocus={autoFocus}
          role="combobox"
          aria-label={variant === 'topbar' ? 'Location search' : 'Search for a location'}
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={listId}
          aria-activedescendant={activeId}
          aria-describedby={
            [describedBy, open && coordinates ? helperId : null].filter(Boolean).join(' ') ||
            undefined
          }
          aria-invalid={fieldInvalid || invalid || undefined}
          placeholder={placeholder}
          value={value}
          maxLength={100}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onChange={(event) => {
            setValue(event.target.value);
            setSubmittedQuery(null);
            setOpen(true);
            clearActive();
          }}
          onKeyDown={onInputKeyDown}
          className={cn(
            'h-11 rounded-xl bg-muted/60 pr-10 pl-10 text-base sm:text-sm',
            variant === 'inline' && 'bg-card',
          )}
        />
        {lookup.isFetching ? (
          <LoaderCircle
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-content-muted motion-safe:animate-spin"
          />
        ) : (
          variant === 'topbar' && (
            <Kbd
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 right-2.5 hidden -translate-y-1/2 lg:inline-flex lg:group-focus-within:hidden"
            >
              /
            </Kbd>
          )
        )}
      </div>
      <div
        data-open={open}
        aria-hidden={!open}
        inert={!open}
        className="invisible absolute inset-x-0 top-[calc(100%+0.375rem)] z-30 max-h-[min(60dvh,28rem)] -translate-y-1 overflow-y-auto overscroll-contain rounded-xl border bg-popover p-1 text-popover-foreground opacity-0 shadow-lg dark:shadow-none motion-safe:transition-[opacity,translate,visibility] motion-safe:duration-150 data-[open=true]:visible data-[open=true]:translate-y-0 data-[open=true]:opacity-100"
      >
        {open && coordinates && (
          <p id={helperId} className="px-2.5 py-2 text-xs text-content-muted">
            Looks like coordinates
          </p>
        )}
        <LocationResultsList
          id={listId}
          sections={sections}
          activeIndex={activeId ? activeIndex : -1}
          query={query}
          busy={lookup.isFetching}
          pending={lookup.isPrevious}
          onActivate={setActiveIndex}
          onSelect={choose}
          onRemove={(id) => {
            input.current?.focus();
            removeRecent(id);
            clearActive();
          }}
          onClear={() => {
            input.current?.focus();
            clearRecents();
            clearActive();
          }}
        />
        {open && query.length === 1 && (
          <p className="px-3 py-3 text-xs text-content-muted">
            Enter at least 2 characters to search.
          </p>
        )}
        {online && !shownError && lookup.isFetching && lookup.results.length === 0 && (
          <LocationRowsSkeleton />
        )}
        {shownError && (
          <ErrorState
            variant="inline"
            titleLevel="h3"
            error={shownError}
            onRetry={retry}
            isRetrying={lookup.isFetching}
          />
        )}
        {!shownError && lookup.isEmpty && (
          <LocationEmptyState query={query} onSearchAll={canSubmit ? submitSearch : undefined} />
        )}
        {lookup.isStale && (
          <p className="px-2.5 py-2 text-xs text-content-muted">Showing saved results</p>
        )}
        {options.some(({ source }) => source === 'nominatim') && <LocationAttribution />}
        {open && showIdle && variant === 'inline' && showGeolocate && (
          <div className="mt-1 border-t pt-1">
            <GeolocateButton
              variant="inline"
              commitToGlobal={commitToGlobal}
              onSelect={resetAfterSelection}
            />
          </div>
        )}
      </div>
    </div>
  );
}
