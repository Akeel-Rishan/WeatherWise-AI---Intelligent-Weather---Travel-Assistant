import { RetryButton } from '@/components/feedback/retry-button';
import { normalizeError } from '@/lib/errors';
import { cn } from '@/lib/utils';
import { SUMMARY_CARD_MIN_HEIGHT, summaryCardSurface } from './ai-summary-skeleton';

export function SummaryRetryRow({
  error,
  onRetry,
  busy = false,
}: {
  error: unknown;
  onRetry: () => void;
  busy?: boolean;
}) {
  const reset = normalizeError(error);
  return (
    <section
      aria-label="Weather summary"
      className={cn(summaryCardSurface, SUMMARY_CARD_MIN_HEIGHT)}
    >
      <div className="flex flex-wrap items-center gap-3">
        <p className="mr-auto text-sm text-content-muted">Summary unavailable right now.</p>
        <RetryButton
          onRetry={onRetry}
          isRetrying={busy}
          retryAt={reset.retryAt}
          retryAfterSeconds={reset.retryAfterSeconds}
        />
      </div>
    </section>
  );
}
