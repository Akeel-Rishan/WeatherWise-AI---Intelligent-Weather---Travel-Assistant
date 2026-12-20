import { memo } from 'react';
import { Button } from '@/components/ui/button';
import type { ChatMessage } from '@/lib/chat/message-model';
import { MessageError } from './message-error';
import { MessageTime } from './message-time';

export const MessageBubble = memo(function MessageBubble({
  message,
  last,
  busy,
  online,
  onRetry,
  onEdit,
  onNewChat,
}: {
  message: Extract<ChatMessage, { role: 'user' }>;
  last: boolean;
  busy: boolean;
  online: boolean;
  onRetry: (id: string) => void;
  onEdit: (id: string) => void;
  onNewChat: () => void;
}) {
  return (
    <article
      aria-label="You said"
      className="group ml-auto flex w-fit max-w-[90%] min-w-0 flex-col items-end gap-1 sm:max-w-[80%]"
    >
      <p className="max-w-full rounded-2xl rounded-br-md border border-primary/20 bg-primary/10 px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]">
        {message.text}
      </p>
      <MessageTime timestamp={message.createdAt} visible={last} />
      {message.status === 'cancelled' && (
        <div className="flex flex-wrap items-center justify-end gap-1 text-xs text-content-muted">
          <span>Stopped</span>
          <Button
            type="button"
            variant="ghost"
            className="min-h-11"
            disabled={busy || !online}
            onClick={() => onRetry(message.id)}
          >
            Resend
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="min-h-11"
            disabled={busy}
            onClick={() => onEdit(message.id)}
          >
            Edit
          </Button>
        </div>
      )}
      {message.status === 'failed' && message.error && (
        <MessageError
          error={message.error}
          busy={busy}
          online={online}
          onRetry={() => onRetry(message.id)}
          onNewChat={onNewChat}
        />
      )}
    </article>
  );
});
