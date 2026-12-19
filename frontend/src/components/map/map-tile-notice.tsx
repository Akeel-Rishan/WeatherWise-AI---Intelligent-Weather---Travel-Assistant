import { CloudOff } from 'lucide-react';

import { RetryButton } from '@/components/feedback/retry-button';

export function MapTileNotice({ onRetry }: { onRetry: () => void }) {
  return (
    <aside
      className="pointer-events-none absolute inset-x-1 bottom-7 z-10 flex justify-center px-2"
      aria-label="Map tile availability"
    >
      <div className="pointer-events-auto flex max-w-88 flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border bg-card p-2 text-xs shadow-sm">
        <CloudOff aria-hidden className="size-4 shrink-0 text-content-muted" />
        <p role="status" className="flex-1">
          Map tiles couldn’t be loaded. Check your connection.
        </p>
        <RetryButton onRetry={onRetry} label="Retry map tiles" />
      </div>
    </aside>
  );
}
