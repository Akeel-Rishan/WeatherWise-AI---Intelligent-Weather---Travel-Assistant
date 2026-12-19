'use client';

import { Info, LoaderCircle } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useId, useMemo, useState } from 'react';

import { ErrorState } from '@/components/feedback/error-state';
import { DateRangeFields } from '@/components/history/date-range-fields';
import { LocationSearch } from '@/components/location/location-search';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useOnlineStatus } from '@/hooks/use-online-status';
import { useUpdateRecord } from '@/hooks/use-update-record';
import { validateRange } from '@/lib/historical/date-range';
import { getMaxEndDate, MAX_NOTES_LENGTH } from '@/lib/historical/limits';
import { editorFields, getEditError, type EditorErrors } from '@/lib/history/edit-errors';
import { formatLocationLabel } from '@/lib/history/format-record';
import {
  getRecordPatch,
  isEmptyPatch,
  requiresRefetch,
  type RecordDraft,
} from '@/lib/history/record-diff';
import type { SavedRecordSummary, UpdateSavedRecord } from '@/types/history';

type EditDialogProps = {
  record: SavedRecordSummary;
  onClose: () => void;
  onRestore?: () => void;
  notesFirst?: boolean;
};

export function EditRecordDialog(props: EditDialogProps) {
  const update = useUpdateRecord(props.record);
  return (
    <EditRecordFormDialog
      {...props}
      pending={update.pending}
      error={update.error}
      onUpdate={(patch) => void update.update(patch, props.onClose, props.onClose)}
    />
  );
}

export function EditRecordFormDialog({
  record,
  onClose,
  onRestore,
  notesFirst = false,
  pending = false,
  error,
  onUpdate,
}: EditDialogProps & {
  pending?: boolean;
  error?: Error | null;
  onUpdate: (patch: UpdateSavedRecord) => void;
}) {
  const id = useId();
  const [draft, setDraft] = useState<RecordDraft>(record);
  const [changingPlace, setChangingPlace] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [errors, setErrors] = useState<EditorErrors>({});
  const [invalid, setInvalid] = useState(false);
  const [editedAfterError, setEditedAfterError] = useState<EditorErrors>({});
  const online = useOnlineStatus();
  const { maxEndDate } = getMaxEndDate(draft.location);
  const patch = getRecordPatch(record, draft);
  const changed = !isEmptyPatch(patch);
  const fetches = requiresRefetch(patch, record);
  const response = useMemo(() => getEditError(error), [error]);
  const notes = draft.notes ?? '';
  const rateLimited = response.view?.kind === 'rate-limited';
  const disabled = pending || !online;

  function errorFor(field: keyof EditorErrors) {
    return errors[field] || (editedAfterError[field] ? undefined : response.fields[field]);
  }
  const fieldId = (field: keyof EditorErrors) => `${id}-${field}`;

  useEffect(() => {
    if (!error) return;
    const first = editorFields.find((field) => response.fields[field]);
    if (first) document.getElementById(`${id}-${first}`)?.focus();
  }, [id, response.fields, error]);

  function change<Field extends keyof RecordDraft>(field: Field, value: RecordDraft[Field]) {
    setDraft((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    if (error) setEditedAfterError((current) => ({ ...current, [field]: 'edited' }));
  }

  function submit() {
    if (disabled || !changed) return;
    const issues: EditorErrors = Object.fromEntries(
      validateRange({ ...draft, maxEndDate }).map(({ field, message }) => [field, message]),
    );
    if (notes.length > MAX_NOTES_LENGTH) issues.notes = 'Use 500 characters or fewer.';
    const first = editorFields.find((field) => issues[field]);
    setErrors(issues);
    setInvalid(Boolean(first));
    if (first) {
      document.getElementById(fieldId(first))?.focus();
      return;
    }
    setEditedAfterError({});
    onUpdate(patch);
  }

  function requestClose() {
    if (pending) return;
    if (changed) setConfirmDiscard(true);
    else onClose();
  }

  function fieldMessage(field: keyof EditorErrors) {
    const message = errorFor(field);
    return message ? (
      <p className="text-xs text-danger-text" id={`${fieldId(field)}-error`}>
        {message}
      </p>
    ) : null;
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) requestClose();
      }}
    >
      <DialogContent
        onOpenAutoFocus={(event) => {
          if (notesFirst) {
            event.preventDefault();
            document.getElementById(fieldId('notes'))?.focus();
          }
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onRestore?.();
        }}
        onEscapeKeyDown={(event) => {
          event.preventDefault();
          requestClose();
        }}
        onInteractOutside={(event) => {
          event.preventDefault();
          requestClose();
        }}
      >
        <div className="grid gap-1">
          <DialogTitle className="text-xl font-semibold">Edit saved record</DialogTitle>
          <DialogDescription className="text-sm text-content-muted">
            Update the search details or notes for this record.
          </DialogDescription>
        </div>
        <form
          className="grid min-w-0 gap-3"
          noValidate
          aria-busy={pending}
          onSubmit={(event) => {
            event.preventDefault();
            if (!rateLimited) submit();
          }}
        >
          {(invalid || Object.keys(response.fields).length > 0) && (
            <p role="alert" className="text-sm font-semibold text-danger-text">
              Check the highlighted fields.
            </p>
          )}
          <div className="grid min-w-0 gap-1.5">
            <label htmlFor={fieldId('location')} className="text-sm font-medium">
              Location
            </label>
            {changingPlace && !pending ? (
              <LocationSearch
                inputId={fieldId('location')}
                variant="inline"
                commitToGlobal={false}
                invalid={Boolean(errorFor('location'))}
                describedBy={errorFor('location') ? `${fieldId('location')}-error` : undefined}
                placeholder="Find a replacement location"
                onSelect={(place) => {
                  change('location', place);
                  setChangingPlace(false);
                  requestAnimationFrame(() =>
                    document.getElementById(fieldId('location'))?.focus(),
                  );
                }}
              />
            ) : (
              <div className="flex min-w-0 items-center justify-between gap-2 rounded-lg border bg-muted/40 px-2.5">
                <span className="truncate text-sm" title={formatLocationLabel(draft.location)}>
                  {formatLocationLabel(draft.location)}
                </span>
                <Button
                  id={fieldId('location')}
                  type="button"
                  variant="ghost"
                  className="min-h-11"
                  disabled={pending}
                  aria-label="Change location"
                  aria-describedby={
                    errorFor('location') ? `${fieldId('location')}-error` : undefined
                  }
                  onClick={() => {
                    setChangingPlace(true);
                    requestAnimationFrame(() =>
                      document.getElementById(fieldId('location'))?.focus(),
                    );
                  }}
                >
                  Change
                </Button>
              </div>
            )}
            {fieldMessage('location')}
          </div>
          <div className="grid min-w-0 gap-2 sm:grid-cols-2">
            <DateRangeFields
              {...draft}
              idPrefix={id}
              maxEndDate={maxEndDate}
              errors={{ startDate: errorFor('startDate'), endDate: errorFor('endDate') }}
              disabled={pending}
              onChange={change}
              onBlur={(field) =>
                setErrors((current) => ({
                  ...current,
                  [field]: validateRange({ ...draft, maxEndDate }).find(
                    (issue) => issue.field === field,
                  )?.message,
                }))
              }
            />
          </div>
          <fieldset
            disabled={pending}
            className="min-w-0"
            aria-invalid={Boolean(errorFor('unit')) || undefined}
            aria-describedby={errorFor('unit') ? `${fieldId('unit')}-error` : undefined}
          >
            <legend className="mb-1.5 text-sm font-medium">Temperature unit</legend>
            <div className="inline-flex rounded-lg border bg-muted/50 p-1">
              {(['celsius', 'fahrenheit'] as const).map((unit) => (
                <label
                  key={unit}
                  className="flex min-h-11 min-w-14 cursor-pointer items-center justify-center gap-1 rounded-md px-2 text-sm has-checked:bg-card has-checked:font-semibold has-checked:shadow-sm has-focus-visible:ring-2 has-focus-visible:ring-ring"
                >
                  <input
                    className="sr-only"
                    type="radio"
                    name={`${id}-record-unit`}
                    id={unit === draft.unit ? fieldId('unit') : undefined}
                    checked={draft.unit === unit}
                    onChange={() => change('unit', unit)}
                  />
                  {unit === 'celsius' ? '°C' : '°F'}
                </label>
              ))}
            </div>
            {fieldMessage('unit')}
          </fieldset>
          <div className="grid gap-1.5">
            <label htmlFor={fieldId('notes')} className="text-sm font-medium">
              Notes (optional)
            </label>
            <textarea
              id={fieldId('notes')}
              rows={3}
              value={notes}
              disabled={pending}
              onChange={(e) => change('notes', e.currentTarget.value)}
              aria-describedby={`${id}-counter${errorFor('notes') ? ` ${fieldId('notes')}-error` : ''}`}
              aria-invalid={
                notes.length > MAX_NOTES_LENGTH || Boolean(errorFor('notes')) || undefined
              }
              className="min-h-24 w-full resize-y rounded-lg border border-input bg-background p-3 text-base sm:text-sm"
            />
            <p
              id={`${id}-counter`}
              aria-live={notes.length >= 450 ? 'polite' : 'off'}
              className={`text-xs ${notes.length > MAX_NOTES_LENGTH ? 'text-danger-text' : 'text-content-muted'}`}
            >
              {notes.length} / {MAX_NOTES_LENGTH} characters
            </p>
            {fieldMessage('notes')}
          </div>
          {fetches && (
            <p className="flex items-start gap-2 rounded-lg bg-accent p-2.5 text-xs text-content-muted">
              <Info aria-hidden className="size-4 shrink-0 text-brand-text" />
              Changing the location, dates or unit fetches the weather data again.
            </p>
          )}
          <span
            className={pending && fetches ? 'text-xs text-content-muted' : 'sr-only'}
            aria-live="polite"
          >
            {pending && fetches ? 'Fetching weather data…' : ''}
          </span>
          {response.existingId && (
            <div role="alert" className="rounded-xl border bg-muted p-3 text-sm">
              <p>A record for this location, dates and unit already exists.</p>
              <Button asChild variant="link" className="min-h-11 px-0">
                <Link href={`/history/saved/${response.existingId}`} onClick={onClose}>
                  View existing record
                </Link>
              </Button>
            </div>
          )}
          {response.view && (
            <ErrorState
              error={response.view}
              variant="compact"
              onRetry={disabled ? undefined : submit}
              isRetrying={pending}
              titleLevel="h3"
            />
          )}
          {confirmDiscard ? (
            <div
              role="group"
              aria-label="Discard changes?"
              className="flex flex-wrap items-center justify-end gap-2"
            >
              <p className="mr-auto text-sm font-semibold">Discard changes?</p>
              <Button
                type="button"
                variant="outline"
                className="min-h-11"
                onClick={() => setConfirmDiscard(false)}
              >
                Keep editing
              </Button>
              <Button type="button" variant="destructive" className="min-h-11" onClick={onClose}>
                Discard changes
              </Button>
            </div>
          ) : (
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                className="min-h-11"
                disabled={pending}
                onClick={requestClose}
              >
                Cancel
              </Button>
              <Tooltip>
                <TooltipTrigger asChild>
                  <span
                    className="inline-flex rounded-md"
                    tabIndex={!changed || !online ? 0 : undefined}
                  >
                    <Button
                      type="submit"
                      className="min-h-11"
                      disabled={
                        !changed || disabled || notes.length > MAX_NOTES_LENGTH || rateLimited
                      }
                    >
                      {pending && <LoaderCircle aria-hidden className="motion-safe:animate-spin" />}
                      {pending ? 'Updating…' : 'Save changes'}
                    </Button>
                  </span>
                </TooltipTrigger>
                {(!changed || !online) && (
                  <TooltipContent>
                    {online ? 'No changes yet' : 'Reconnect to save changes.'}
                  </TooltipContent>
                )}
              </Tooltip>
            </div>
          )}
        </form>
      </DialogContent>
    </Dialog>
  );
}
