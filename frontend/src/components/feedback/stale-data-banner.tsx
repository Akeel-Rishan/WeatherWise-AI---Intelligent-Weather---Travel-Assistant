import { normalizeError } from '@/lib/errors';

import { ErrorState } from './error-state';

export function StaleDataBanner({
  error,
  onRetry,
  isRetrying,
}: {
  error: unknown;
  onRetry: () => void;
  isRetrying?: boolean;
}) {
  const view = normalizeError(error);
  return (
    <ErrorState
      error={{
        ...view,
        title: "Couldn't refresh. Showing the last loaded data.",
        message: view.kind === 'rate-limited' ? view.message : '',
      }}
      variant="banner"
      dynamic
      onRetry={onRetry}
      isRetrying={isRetrying}
    />
  );
}
