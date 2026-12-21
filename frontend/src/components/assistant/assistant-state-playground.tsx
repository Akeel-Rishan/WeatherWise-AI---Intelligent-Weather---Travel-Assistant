'use client';
import { errorView, type AppErrorView } from '@/lib/errors';
import {
  answer,
  blocked,
  clarification,
  current,
  fallback,
  forecast,
  historical,
  hourly,
  nulls,
  saved,
  stale,
} from '@/test/fixtures/chat/fixtures';
import type { ChatResponse } from '@/types/chat';
import { AiUnavailableBanner } from './ai-unavailable-banner';
import { AssistantMessage } from './assistant-message';
import { EmptyState } from './empty-state';
import { MessageError } from './message-error';
import { SessionResetDivider } from './session-reset-divider';
import { TypingIndicator } from './typing-indicator';

const noop = () => undefined;
const errors: Exclude<AppErrorView['kind'], 'ignore'>[] = [
  'offline',
  'network',
  'timeout',
  'rate-limited',
  'upstream',
  'validation',
  'not-found',
  'parse',
  'unknown',
];
const samples = [
  {
    label: 'Current, forecast, and hourly weather',
    response: { ...answer, cards: [current, forecast, hourly] },
  },
  {
    label: 'Historical weather and saved records',
    response: { ...answer, cards: [historical, saved] },
  },
  { label: 'Location clarification', response: clarification },
  {
    label: 'Fallback with saved and missing data',
    response: { ...fallback, cards: [stale, nulls] },
  },
  { label: 'Blocked reply', response: blocked },
] satisfies { label: string; response: ChatResponse }[];

export function AssistantStatePlayground() {
  return (
    <section className="grid min-w-0 grid-cols-1 gap-4" aria-labelledby="assistant-states">
      <h2 id="assistant-states" className="text-lg font-semibold">
        AI assistant states
      </h2>
      <AiUnavailableBanner />
      <EmptyState location="Colombo" online onSend={noop} />
      <TypingIndicator label="Checking the forecast for Ella" />
      {samples.map(({ label, response }) => (
        <div key={label} className="space-y-2">
          <h3 className="text-sm font-semibold">{label}</h3>
          <AssistantMessage
            message={{
              id: response.messageId,
              role: 'assistant',
              status: 'sent',
              text: response.reply.text,
              response,
              createdAt: Date.parse(response.generatedAt),
            }}
            active
            last
            unit="celsius"
            onSelect={noop}
            onSend={noop}
          />
        </div>
      ))}
      <SessionResetDivider />
      <div className="grid min-w-0 gap-2 lg:grid-cols-2">
        {errors.map((kind) => (
          <MessageError
            key={kind}
            error={errorView(kind)}
            busy={false}
            online
            onRetry={noop}
            onNewChat={noop}
          />
        ))}
        <MessageError
          error={{
            ...errorView('rate-limited', {
              title: "You've reached today's message limit",
              retryable: false,
            }),
            action: 'daily-cap',
          }}
          busy={false}
          online
          onRetry={noop}
          onNewChat={noop}
        />
        <MessageError
          error={{
            ...errorView('validation', { title: 'This conversation is getting long.' }),
            action: 'new-chat',
          }}
          busy={false}
          online
          onRetry={noop}
          onNewChat={noop}
        />
      </div>
    </section>
  );
}
