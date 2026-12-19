import { CircleAlert } from 'lucide-react';
import { z } from 'zod';

import { Button } from '@/components/ui/button';
import { ApiError } from '@/types/api';

const fieldErrors = z.array(z.object({ message: z.string() }));

export function locationErrorMessage(error: Error | null): string {
  if (!(error instanceof ApiError)) return 'Could not load locations. Please try again.';
  if (error.status === 429) return 'Too many searches. Please wait a moment.';
  if (error.status === 400) {
    const details = fieldErrors.safeParse(error.details);
    if (details.success && details.data.length)
      return details.data.map(({ message }) => message).join('. ');
  }
  return error.message;
}

export function LocationErrorState({
  error,
  onRetry,
}: {
  error: Error | null;
  onRetry: () => void;
}) {
  const canRetry = !(
    error instanceof ApiError &&
    error.status !== undefined &&
    error.status >= 400 &&
    error.status < 500
  );
  return (
    <div className="flex gap-3 px-3 py-4">
      <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-danger-text" />
      <div className="min-w-0">
        <p className="text-sm leading-5 break-words text-danger-text">
          {locationErrorMessage(error)}
        </p>
        {canRetry && (
          <Button type="button" variant="outline" className="mt-2 min-h-11" onClick={onRetry}>
            Retry
          </Button>
        )}
      </div>
    </div>
  );
}
