import { Sparkles } from 'lucide-react';
export function TypingIndicator({ label = 'Thinking…' }: { label?: string }) {
  return (
    <div
      aria-hidden="true"
      className="flex items-center gap-2 rounded-xl border bg-card p-3 text-sm text-content-muted"
    >
      <Sparkles className="size-4 text-brand-text" />
      <span className="flex gap-1">
        {[0, 1, 2].map((index) => (
          <span
            key={index}
            style={{ animationDelay: `${index * 140}ms` }}
            className="size-1 rounded-full bg-current motion-safe:animate-pulse"
          />
        ))}
      </span>
      {label}
    </div>
  );
}
