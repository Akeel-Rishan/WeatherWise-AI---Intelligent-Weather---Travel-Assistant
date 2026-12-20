import { z } from 'zod';
import { errorView, type AppErrorView } from '@/lib/errors';
import {
  chatPlaceSchema,
  chatResponseSchema,
  type ChatPlace,
  type ChatResponse,
} from '@/types/chat';

const statuses = z.enum(['sent', 'pending', 'failed', 'cancelled']);
const base = z.object({
  id: z.uuid(),
  text: z.string(),
  createdAt: z.number().nonnegative(),
  status: statuses,
});
const kind = z.enum([
  'offline',
  'network',
  'timeout',
  'rate-limited',
  'upstream',
  'validation',
  'not-found',
  'parse',
  'unknown',
  'ignore',
]);
export type ChatError = AppErrorView & { action?: 'new-chat' | 'daily-cap' };
const storedError = z.object({
  kind: z.union([kind, z.enum(['new-chat', 'daily-cap'])]),
  message: z.string(),
});
const user = base.extend({
  role: z.literal('user'),
  kind: z.literal('clarification-choice').optional(),
  requestText: z.string().optional(),
  locationChoice: chatPlaceSchema.optional(),
  label: z.string().optional(),
});
const storedMessage = z.discriminatedUnion('role', [
  user.extend({ error: storedError.optional() }),
  base.extend({ role: z.literal('assistant'), response: chatResponseSchema }),
  base.extend({ role: z.literal('system-notice'), kind: z.literal('session-reset') }),
]);
type StoredMessage = z.infer<typeof storedMessage>;
export type ChatMessage =
  Exclude<StoredMessage, { role: 'user' }> | (z.infer<typeof user> & { error?: ChatError });
export type Transcript = { sessionId: string | null; messages: ChatMessage[] };
const stateSchema = z.strictObject({
  sessionId: z.uuid().nullable(),
  messages: z.array(storedMessage),
});
export const resetNotice =
  'The assistant restarted and no longer remembers the messages above. Your earlier messages are shown for reference.';

export function appendUser(messages: ChatMessage[], entry: Extract<ChatMessage, { role: 'user' }>) {
  return trimToLimit([...messages, entry]);
}
export function markFailed(messages: ChatMessage[], id: string, error: ChatError) {
  return messages.map((m) =>
    m.id === id && m.role === 'user' ? { ...m, status: 'failed' as const, error } : m,
  );
}
export function markCancelled(messages: ChatMessage[], id: string) {
  return messages.map((m) =>
    m.id === id && m.role === 'user' ? { ...m, status: 'cancelled' as const, error: undefined } : m,
  );
}
export function appendAssistant(messages: ChatMessage[], id: string, response: ChatResponse) {
  const sent = messages.map((m) =>
    m.role === 'user' && m.id === id ? { ...m, status: 'sent' as const, error: undefined } : m,
  );
  return trimToLimit([
    ...sent,
    {
      id: response.messageId,
      role: 'assistant',
      text: response.reply.text,
      createdAt: Date.parse(response.generatedAt),
      status: 'sent',
      response,
    },
  ]);
}
export function insertSessionResetNotice(
  messages: ChatMessage[],
  id: string,
  noticeId: string,
  at = Date.now(),
) {
  const index = messages.findIndex((m) => m.id === id);
  if (index < 1) return messages;
  return trimToLimit([
    ...messages.slice(0, index),
    {
      id: noticeId,
      role: 'system-notice',
      text: resetNotice,
      createdAt: at,
      status: 'sent',
      kind: 'session-reset',
    },
    ...messages.slice(index),
  ]);
}
export function trimToLimit(messages: ChatMessage[], limit = 50) {
  if (messages.length <= limit && messages[0]?.role !== 'assistant') return messages;
  const trimmed = messages.slice(Math.max(0, messages.length - limit));
  while (trimmed[0]?.role === 'assistant') trimmed.shift();
  return trimmed;
}
export function serializeForStorage(state: Transcript) {
  return JSON.stringify({
    version: 1,
    state: {
      sessionId: state.sessionId,
      messages: trimToLimit(state.messages).map((message) => {
        if (message.role !== 'user') return message;
        const { error, ...rest } = message;
        if (message.status === 'pending')
          return {
            ...rest,
            status: 'failed',
            error: { kind: 'network', message: 'This reply was interrupted. Resend to try again.' },
          };
        return {
          ...rest,
          ...(error ? { error: { kind: error.action ?? error.kind, message: error.message } } : {}),
        };
      }),
    },
  });
}
export function deserialize(value: string | null): Transcript {
  const empty = { sessionId: null, messages: [] };
  try {
    const result = z
      .strictObject({ version: z.literal(1), state: stateSchema })
      .safeParse(value ? JSON.parse(value) : null);
    if (!result.success) return empty;
    return {
      sessionId: result.data.state.sessionId,
      messages: trimToLimit(
        result.data.state.messages.map((message) => {
          if (message.role !== 'user') return message;
          const { error, ...rest } = message;
          const resumed =
            error ??
            (message.status === 'pending'
              ? {
                  kind: 'network' as const,
                  message: 'This reply was interrupted. Resend to try again.',
                }
              : undefined);
          return {
            ...rest,
            status: message.status === 'pending' ? 'failed' : message.status,
            error: resumed ? restoreError(resumed) : undefined,
          };
        }),
      ),
    };
  } catch {
    return empty;
  }
}

function restoreError({ kind, message }: z.infer<typeof storedError>): ChatError {
  if (kind === 'daily-cap') {
    return {
      ...errorView('rate-limited', {
        title: "You've reached today's message limit",
        message,
        retryable: false,
      }),
      action: kind,
    };
  }
  if (kind === 'new-chat') {
    return {
      ...errorView('validation', { title: 'This conversation is getting long.', message }),
      action: kind,
    };
  }
  return errorView(kind, { message, ...(kind === 'offline' ? { retryable: true } : {}) });
}
export type { ChatPlace };
