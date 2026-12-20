import { ErrorState } from '@/components/feedback/error-state';
import { Button } from '@/components/ui/button';
import type { ChatError } from '@/lib/chat/message-model';

export function MessageError({
  error,
  busy,
  online,
  onRetry,
  onNewChat,
}: {
  error: ChatError;
  busy: boolean;
  online: boolean;
  onRetry: () => void;
  onNewChat: () => void;
}) {
  return (
    <ErrorState
      error={error}
      variant="compact"
      titleLevel="h3"
      className="flex-wrap"
      isRetrying={busy}
      onRetry={online ? onRetry : undefined}
      footer={
        error.action === 'new-chat' ? (
          <Button type="button" className="min-h-11" onClick={onNewChat}>
            Start a new chat
          </Button>
        ) : null
      }
    />
  );
}
