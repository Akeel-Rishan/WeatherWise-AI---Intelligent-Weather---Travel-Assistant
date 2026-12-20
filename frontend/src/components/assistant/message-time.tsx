import { useNow } from '@/hooks/use-now';
import { formatRelativeTime } from '@/lib/relative-time';
import { cn } from '@/lib/utils';
export function MessageTime({ timestamp, visible }: { timestamp: number; visible: boolean }) {
  const date = new Date(timestamp);
  const now = useNow();
  return (
    <time
      dateTime={date.toISOString()}
      title={date.toLocaleString()}
      className={cn(
        'text-xs text-content-muted',
        !visible && 'opacity-0 group-focus-within:opacity-100 group-hover:opacity-100',
      )}
    >
      {formatRelativeTime(date.toISOString(), now)}
    </time>
  );
}
