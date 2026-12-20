'use client';
import { useLayoutEffect, useRef } from 'react';
import { useStickToBottom } from '@/hooks/use-stick-to-bottom';
import type { ChatMessage } from '@/lib/chat/message-model';
import type { ChatProgress, ChatRequest, ClarificationOption } from '@/types/chat';
import { AssistantMessage } from './assistant-message';
import { EmptyState } from './empty-state';
import { JumpToLatest } from './jump-to-latest';
import { MessageBubble } from './message-bubble';
import { SessionResetDivider } from './session-reset-divider';
import { TypingIndicator } from './typing-indicator';

type Props = {
  messages: ChatMessage[];
  unit: ChatRequest['context']['unit'];
  online: boolean;
  location?: string;
  busy: boolean;
  progress: ChatProgress | null;
  onSend: (text: string) => void;
  onSelect: (option: ClarificationOption) => void;
  onRetry: (id: string) => void;
  onEdit: (id: string) => void;
  onNewChat: () => void;
};
export function MessageList({
  messages,
  unit,
  online,
  location,
  busy,
  progress,
  onSend,
  onSelect,
  onRetry,
  onEdit,
  onNewChat,
}: Props) {
  const { container, content, onScroll, scrollToBottom, scrollToElementTop, showJump } =
    useStickToBottom();
  const latestNode = useRef<HTMLDivElement>(null);
  const seen = useRef<string | null>(null);
  const latest = messages.at(-1);
  const latestKey = latest ? `${latest.id}:${latest.status}` : null;
  useLayoutEffect(() => {
    if (seen.current === latestKey) return;
    seen.current = latestKey;
    if (!latestNode.current) return;
    if (latest?.role === 'user' && latest.status === 'pending') scrollToBottom();
    if (latest?.role === 'assistant') scrollToElementTop(latestNode.current);
  }, [latestKey, latest, scrollToBottom, scrollToElementTop]);
  return (
    <div className="relative min-h-0 flex-1">
      <div
        ref={container}
        onScroll={onScroll}
        tabIndex={0}
        aria-label="Conversation transcript"
        className="absolute inset-0 overflow-x-hidden overflow-y-auto overscroll-contain rounded-lg focus-visible:ring-2 focus-visible:ring-ring"
      >
        <div ref={content} className="min-w-0 px-0.5 pt-1 pb-3">
          {!messages.length && <EmptyState location={location} online={online} onSend={onSend} />}
          <div
            role="log"
            aria-label="Conversation"
            aria-busy={busy}
            className="space-y-3 sm:space-y-5"
          >
            {messages.map((message, index) => {
              const last = index === messages.length - 1;
              const next = messages[index + 1];
              const selected =
                next?.role === 'user' && next.kind === 'clarification-choice'
                  ? next.label
                  : undefined;
              return (
                <div
                  ref={last ? latestNode : undefined}
                  data-message-id={message.id}
                  key={message.id}
                  className="min-w-0 motion-safe:animate-[assistant-entry_180ms_ease-out]"
                >
                  {message.role === 'assistant' ? (
                    <AssistantMessage
                      message={message}
                      active={last && !busy && online}
                      last={last}
                      selected={selected}
                      unit={unit}
                      onSend={onSend}
                      onSelect={onSelect}
                    />
                  ) : message.role === 'system-notice' ? (
                    <SessionResetDivider />
                  ) : (
                    <MessageBubble
                      message={message}
                      last={last}
                      busy={busy}
                      online={online}
                      onRetry={onRetry}
                      onEdit={onEdit}
                      onNewChat={onNewChat}
                    />
                  )}
                </div>
              );
            })}
            {busy && <TypingIndicator label={progress?.label} />}
          </div>
        </div>
      </div>
      {showJump && <JumpToLatest onClick={scrollToBottom} />}
    </div>
  );
}
