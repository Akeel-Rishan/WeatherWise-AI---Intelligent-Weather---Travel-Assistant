import { CloudOff } from 'lucide-react';

import { RetryButton } from '@/components/feedback/retry-button';
import { cn } from '@/lib/utils';

const messages = {
  'missing-key': 'Map unavailable: API key not configured',
  'missing-id': 'Map unavailable: Map ID not configured',
  network: 'Map couldn’t be loaded. Check your connection.',
  auth: 'Map unavailable: check the Google Maps API key and billing.',
};

export type MapFailure = keyof typeof messages;

export function MapStatusNotice({
  failure,
  onRetry,
  overlay = false,
}: {
  failure: MapFailure;
  onRetry?: () => void;
  overlay?: boolean;
}) {
  return (
    <aside
      className={cn(
        'pointer-events-none absolute z-10 grid place-items-center p-3',
        overlay ? 'inset-x-1 bottom-8' : 'inset-0 ml-12',
      )}
      aria-label="Map availability"
    >
      <div className="pointer-events-auto flex max-w-80 flex-wrap items-center gap-2 rounded-xl border bg-card p-3 text-xs shadow-sm">
        <CloudOff aria-hidden className="size-4 shrink-0 text-content-muted" />
        <div className="min-w-28 flex-1" role="status">
          <p>{messages[failure]}</p>
          {!overlay && <p className="mt-1 text-content-muted">Use the search or the panel.</p>}
        </div>
        {onRetry && <RetryButton onRetry={onRetry} label="Retry map" />}
      </div>
    </aside>
  );
}
