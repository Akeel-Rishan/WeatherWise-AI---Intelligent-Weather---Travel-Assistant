'use client';

import { LoaderCircle, MapPin, Search } from 'lucide-react';
import { useState } from 'react';

import { useAnnounce } from '@/components/feedback/live-region';
import { LocationSearch } from '@/components/location/location-search';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { daysBetweenInclusive, validateRange, type RangeFields } from '@/lib/historical/date-range';
import { getMaxEndDate, MAX_RANGE_DAYS } from '@/lib/historical/limits';
import { getPresets } from '@/lib/historical/presets';
import type { ExplorerDraft, ExplorerSearch } from '@/lib/historical/search-params';
import type { Location } from '@/types/location';

import {
  DateRangeFields,
  explorerFields,
  type ExplorerErrors,
  type ExplorerField,
} from './date-range-fields';
import { formGrid } from './history-layout';
import { RangePresets } from './range-presets';

export const explorerFormId = 'historical-explorer-form';

export function ExplorerForm({
  draft,
  busy,
  online,
  unit,
  serverErrors,
  onDraft,
  onSubmit,
  onReset,
  urlKey,
}: {
  draft: ExplorerDraft;
  busy: boolean;
  online: boolean;
  unit: string;
  serverErrors?: ExplorerErrors;
  onDraft: (draft: ExplorerDraft) => void;
  onSubmit: (query: ExplorerSearch) => void;
  onReset: () => void;
  urlKey: string;
}) {
  const [localErrors, setLocalErrors] = useState<ExplorerErrors>({});
  const [summary, setSummary] = useState(false);
  const [previousUrl, setPreviousUrl] = useState(urlKey);
  if (previousUrl !== urlKey) {
    setPreviousUrl(urlKey);
    setLocalErrors({});
    setSummary(false);
  }
  const announce = useAnnounce();
  const { maxEndDate, approximate } = getMaxEndDate(draft.location);
  const presets = getPresets(maxEndDate);
  const days = daysBetweenInclusive(draft.startDate, draft.endDate);
  const errors = { ...serverErrors, ...localErrors };

  function check(range: RangeFields) {
    return validateRange({ ...range, maxEndDate });
  }

  function submit(range: RangeFields) {
    if (!draft.location || busy || !online) return;
    const issues = check(range);
    setLocalErrors(Object.fromEntries(issues.map(({ field, message }) => [field, message])));
    setSummary(issues.length > 0);
    if (issues.length) {
      announce(`Check the date range. ${issues.map(({ message }) => message).join('. ')}`);
      document.getElementById(explorerFields[issues[0].field])?.focus();
      return;
    }
    onSubmit({ ...range, location: draft.location });
  }

  function clear(field: ExplorerField) {
    setLocalErrors((old) => ({ ...old, [field]: undefined }));
    setSummary(false);
  }

  function selectLocation(location: Location) {
    const limit = getMaxEndDate(location).maxEndDate;
    const initial = getPresets(limit)[0];
    const endDate = draft.endDate && draft.endDate <= limit ? draft.endDate : initial.endDate;
    const startDate =
      draft.startDate && draft.startDate <= endDate ? draft.startDate : initial.startDate;
    setLocalErrors({});
    setSummary(false);
    onDraft({ location, startDate, endDate });
  }

  const searchButton = (
    <Button
      type="submit"
      className="min-h-11 w-full whitespace-normal"
      disabled={!draft.location || busy || !online}
      aria-busy={busy}
    >
      {busy ? (
        <LoaderCircle aria-hidden className="motion-safe:animate-spin" />
      ) : (
        <Search aria-hidden />
      )}
      {!online ? 'Offline' : busy ? 'Loading weather…' : 'Get weather history'}
    </Button>
  );

  return (
    <Card className="min-w-0 gap-0 rounded-2xl p-4 sm:p-5">
      <form
        id={explorerFormId}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          submit(draft);
        }}
        className="grid min-w-0 gap-3"
      >
        {summary && Object.values(errors).some(Boolean) && (
          <p className="text-sm font-semibold text-danger-text">
            Check the highlighted date fields.
          </p>
        )}
        <div className={formGrid}>
          <div className="grid min-w-0 content-start gap-1.5">
            <label htmlFor={explorerFields.location} className="text-sm font-medium">
              Location
            </label>
            <LocationSearch
              inputId={explorerFields.location}
              variant="inline"
              showGeolocate
              commitToGlobal={false}
              placeholder="Search for a location"
              onSelect={selectLocation}
              invalid={Boolean(errors.location)}
              describedBy={
                errors.location
                  ? 'explorer-location-error'
                  : draft.location
                    ? 'explorer-selected-location'
                    : undefined
              }
            />
            {draft.location && (
              <p
                className="flex min-w-0 items-center gap-1.5 text-xs text-content-muted"
                id="explorer-selected-location"
                title={draft.location.displayName}
              >
                <MapPin aria-hidden className="size-3.5 shrink-0" />
                <span className="truncate">{draft.location.displayName}</span>
              </p>
            )}
            {errors.location && (
              <p id="explorer-location-error" className="text-xs text-danger-text">
                {errors.location}
              </p>
            )}
          </div>
          <DateRangeFields
            {...draft}
            maxEndDate={maxEndDate}
            errors={errors}
            onChange={(field, value) => {
              clear(field);
              onDraft({ ...draft, [field]: value });
            }}
            onBlur={(field) => {
              const issue = check(draft).find((item) => item.field === field);
              setLocalErrors((old) => ({ ...old, [field]: issue?.message }));
            }}
          />
          <div className="grid gap-1.5 sm:pt-[1.625rem]">
            {online ? (
              searchButton
            ) : (
              <Tooltip>
                <TooltipTrigger asChild>
                  <span tabIndex={0}>{searchButton}</span>
                </TooltipTrigger>
                <TooltipContent>Reconnect to search for past weather.</TooltipContent>
              </Tooltip>
            )}
            <Button
              type="button"
              variant="ghost"
              className="min-h-10 w-full text-content-muted"
              onClick={() => {
                setLocalErrors({});
                setSummary(false);
                onReset();
              }}
            >
              Reset
            </Button>
          </div>
        </div>
        {draft.location && (
          <RangePresets
            presets={presets}
            selected={draft}
            disabled={busy || !online}
            onSelect={(range) => {
              onDraft({ ...draft, ...range });
              submit(range);
            }}
          />
        )}
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-xs text-content-muted">
          <span aria-live="polite">
            {days > 0 && days <= MAX_RANGE_DAYS
              ? `${days} ${days === 1 ? 'day' : 'days'} selected`
              : `Maximum range is ${MAX_RANGE_DAYS} days`}
          </span>
          {draft.location && approximate && <span>Latest date estimated in UTC</span>}
          <span
            id={explorerFields.unit}
            tabIndex={-1}
            aria-describedby={errors.unit ? 'explorer-unit-error' : undefined}
            className="sm:ml-auto"
          >
            Showing {unit}
          </span>
          {errors.unit && (
            <span id="explorer-unit-error" className="text-danger-text">
              {errors.unit}
            </span>
          )}
        </div>
      </form>
    </Card>
  );
}
