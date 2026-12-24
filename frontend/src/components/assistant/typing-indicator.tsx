import { Ellipsis } from 'lucide-react';
export function TypingIndicator({ label = 'Thinking…' }: { label?: string }) {
  return (
    <div
      aria-hidden="true"
      className="flex w-fit items-center gap-2 rounded-lg border bg-card px-3 py-2 text-sm text-content-muted"
    >
      <Ellipsis className="size-4 text-brand-text" strokeWidth={1.75} />
      {label}
    </div>
  );
}
