import { Cloud } from 'lucide-react';
export function AiUnavailableBanner() {
  return (
    <aside className="flex shrink-0 items-start gap-2 rounded-xl border bg-muted px-3 py-2 text-xs text-content-muted">
      <Cloud aria-hidden="true" className="size-4 shrink-0" />
      The AI assistant is currently unavailable. You&apos;ll still get the latest weather data
      directly.
    </aside>
  );
}
