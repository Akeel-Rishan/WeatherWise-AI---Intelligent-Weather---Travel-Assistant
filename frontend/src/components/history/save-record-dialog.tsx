'use client';

import { LoaderCircle } from 'lucide-react';
import { useState, type ReactNode } from 'react';

import { ErrorState } from '@/components/feedback/error-state';
import { Button } from '@/components/ui/button';
import { DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { normalizeError } from '@/lib/errors';
import { secondaryLabel } from '@/lib/format-location';
import { formatDateRange } from '@/lib/historical/date-range';
import { MAX_NOTES_LENGTH } from '@/lib/historical/limits';
import { ApiError } from '@/types/api';
import type { HistoricalWeatherResult } from '@/types/historical';
import type { Location } from '@/types/location';

export function SaveRecordDialog({
  location,
  result,
  pending,
  error,
  onCancel,
  onSave,
  onCloseAutoFocus,
}: {
  location: Location;
  result: HistoricalWeatherResult;
  pending: boolean;
  error: Error | null;
  onCancel: () => void;
  onSave: (notes: string) => void;
  onCloseAutoFocus: (event: Event) => void;
}) {
  const [notes, setNotes] = useState('');
  const cleaned = notes.replace(/\p{Cc}/gu, '').trim();
  const tooLong = cleaned.length > MAX_NOTES_LENGTH || notes.length > MAX_NOTES_LENGTH;
  const secondary = secondaryLabel(location);
  const shortSummary = result.summary.match(/^.*?[.!?](?:\s|$)/)?.[0].trim() ?? result.summary;
  const limited = error instanceof ApiError && error.status === 429;
  const conflict = error instanceof ApiError && error.status === 409;
  const submit = () => {
    if (!pending && !tooLong) onSave(cleaned);
  };
  const stopClosing = (event: Event) => {
    if (pending) event.preventDefault();
  };

  let feedback: ReactNode;
  if (error && !conflict) {
    const view = normalizeError(error);
    if (error instanceof ApiError && view.kind === 'upstream' && error.message) {
      view.message = error.message;
    }
    feedback = (
      <ErrorState
        variant="compact"
        titleLevel="h3"
        error={view}
        onRetry={tooLong ? undefined : submit}
        isRetrying={pending}
      />
    );
  }

  return (
    <DialogContent
      onEscapeKeyDown={stopClosing}
      onPointerDownOutside={stopClosing}
      onInteractOutside={stopClosing}
      onCloseAutoFocus={onCloseAutoFocus}
    >
      <div className="grid gap-1">
        <DialogTitle className="text-xl font-semibold">Save to weather history</DialogTitle>
        <DialogDescription className="text-sm text-content-muted">
          We’ll save the weather data for this location and date range so you can view or export it
          later.
        </DialogDescription>
      </div>
      <div className="grid gap-1 rounded-xl border bg-muted/55 p-3 text-sm">
        <p className="font-semibold">
          {location.name}
          {secondary ? ` · ${secondary}` : ''}
        </p>
        <p className="text-content-muted">
          {formatDateRange(result.range)} · {result.units.temperature}
        </p>
        <p className="text-content-muted">{shortSummary}</p>
      </div>
      <form
        className="grid min-w-0 gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (!limited) submit();
        }}
        aria-busy={pending}
      >
        <label htmlFor="history-save-notes" className="text-sm font-medium">
          Notes (optional)
        </label>
        <textarea
          id="history-save-notes"
          value={notes}
          readOnly={pending}
          onChange={(event) => setNotes(event.target.value)}
          placeholder="e.g. Planning notes for the Ella trip"
          rows={3}
          aria-describedby="history-notes-counter"
          aria-invalid={tooLong || undefined}
          className="min-h-24 w-full resize-y rounded-lg border border-input bg-background p-3 text-base placeholder:text-muted-foreground sm:text-sm"
        />
        <p
          id="history-notes-counter"
          aria-live={notes.length >= 450 ? 'polite' : 'off'}
          className={`text-xs ${tooLong ? 'text-danger-text' : 'text-content-muted'}`}
        >
          {notes.length} / {MAX_NOTES_LENGTH} characters
          {tooLong && ` · Use ${MAX_NOTES_LENGTH} characters or fewer`}
        </p>
        {feedback}
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            disabled={pending}
            onClick={onCancel}
          >
            Cancel
          </Button>
          <Button type="submit" className="min-h-11" disabled={pending || tooLong || limited}>
            {pending && <LoaderCircle aria-hidden className="motion-safe:animate-spin" />}
            {pending ? 'Saving…' : 'Save record'}
          </Button>
        </div>
      </form>
    </DialogContent>
  );
}
