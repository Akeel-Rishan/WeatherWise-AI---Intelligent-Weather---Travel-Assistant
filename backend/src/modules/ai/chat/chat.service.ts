import { currentTime } from '../../../lib/clock.js';
import { createHash, randomUUID } from 'node:crypto';
import { env } from '../../../config/env.js';
import { AppError } from '../../../utils/AppError.js';
import { logger } from '../../../utils/logger.js';
import { getLlmProvider } from '../llm/factory.js';
import { aiTools } from '../tools/index.js';
import { placeKey } from './cards.js';
import { chatResponse, type ChatBody, type ChatEvent, type ChatResponse } from './chat.schemas.js';
import { sanitizeUserMessage } from './input.js';
import { busyError, createConcurrencyGate, createDailyCap } from './limits.js';
import { runChatTurn, type ChatDependencies } from './orchestrator.js';
import { createSessionStore, tryAcquire, type SessionStore } from './session-store.js';

export type ChatSettings = ChatDependencies['config'] &
  Pick<
    typeof env,
    | 'AI_SESSION_TTL_MS'
    | 'AI_MAX_SESSIONS'
    | 'AI_MAX_TURNS_PER_SESSION'
    | 'AI_DAILY_MESSAGE_CAP'
    | 'AI_MAX_CONCURRENT_LLM'
    | 'AI_MAX_USER_MESSAGE_CHARS'
  > &
  Partial<Pick<typeof env, 'AI_GLOBAL_DAILY_MESSAGE_CAP' | 'AI_ENABLED'>>;
export type StartOptions = {
  ip: string;
  signal: AbortSignal;
  onEvent?: (event: ChatEvent) => void;
  onDiagnostics?: (info: { rejectedClaims: string[] }) => void;
};
export function percentile(samples: number[], fraction: number) {
  const sorted = [...samples].sort((a, b) => a - b);
  return sorted.length
    ? sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * fraction) - 1)]
    : 0;
}

export function createChatService({
  config,
  provider,
  tools,
  now = currentTime,
  store = createSessionStore({
    ttlMs: config.AI_SESSION_TTL_MS,
    maxSessions: config.AI_MAX_SESSIONS,
    now: () => now().getTime(),
  }),
}: {
  config: ChatSettings;
  provider: ChatDependencies['provider'];
  tools: ChatDependencies['tools'];
  now?: () => Date;
  store?: SessionStore;
}) {
  const daily = createDailyCap(config.AI_DAILY_MESSAGE_CAP, () => now().getTime());
  const globalDaily = createDailyCap(
    config.AI_GLOBAL_DAILY_MESSAGE_CAP ?? 2000,
    () => now().getTime(),
    'The assistant has reached its daily limit. Weather data is still available.',
  );
  let globalDailyRejected = 0;
  const gate = createConcurrencyGate(config.AI_MAX_CONCURRENT_LLM);
  const active = new Map<string, AbortController>();
  const latencies: number[] = [];
  let messagesTotal = 0,
    fallbackTotal = 0,
    groundingFailTotal = 0;

  function begin(input: ChatBody, options: StartOptions) {
    const message = sanitizeUserMessage(input.message, config.AI_MAX_USER_MESSAGE_CHARS);
    options.signal.throwIfAborted();
    const existing = input.sessionId ? store.get(input.sessionId) : undefined;
    if (existing?.busy) throw AppError.conflict("I'm still working on your previous message.");
    if (existing && existing.turns.length >= config.AI_MAX_TURNS_PER_SESSION)
      throw AppError.badRequest('This conversation is getting long. Start a new chat.');
    const picked = input.locationChoice;
    const matched =
      picked && existing?.pending.find((candidate) => placeKey(candidate) === placeKey(picked));
    if (picked && !matched)
      throw AppError.validation([
        {
          path: 'locationChoice',
          source: 'body',
          message: 'Choose one of the locations offered in the previous reply.',
        },
      ]);
    daily.check(options.ip);
    try {
      globalDaily.check('all');
    } catch (error) {
      globalDailyRejected++;
      throw error;
    }
    const releaseSlot = gate.acquire();
    const session = existing ?? store.create();
    if (!session) {
      releaseSlot();
      throw busyError();
    }
    const unlock = tryAcquire(session);
    if (!unlock) {
      releaseSlot();
      throw AppError.conflict("I'm still working on your previous message.");
    }
    store.touch(session);
    daily.increment(options.ip);
    globalDaily.increment('all');
    const reset = Boolean(input.sessionId && !existing);
    const deleted = new AbortController();
    active.set(session.id, deleted);
    const signal = AbortSignal.any([deleted.signal, options.signal]);
    let started: Promise<ChatResponse> | undefined;

    let cleaned = false;
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      active.delete(session.id);
      unlock();
      store.touch(session);
      releaseSlot();
    };
    const execute = async () => {
      try {
        options.onEvent?.({
          type: 'session',
          data: { sessionId: session.id, sessionReset: reset },
        });
        const { draft, focus, timings, rejectedClaims } = await runChatTurn({
          session,
          message,
          context: input.context,
          locationChoice: matched,
          signal,
          onEvent: options.onEvent,
          deps: { provider, tools, config, now },
        });
        signal.throwIfAborted();
        const response = chatResponse.parse({
          ...draft,
          sessionId: session.id,
          sessionReset: reset,
          messageId: randomUUID(),
          turn: session.turns.length + 1,
        });
        session.turns.push({
          userText: message,
          assistantText: response.reply.text,
          at: response.generatedAt,
          toolDigest: response.toolsUsed
            .map((tool) => tool.name)
            .join(', ')
            .slice(0, 180),
        });
        session.focus = focus;
        session.pending = response.clarification?.options ?? [];
        session.pendingComparisonPlace = response.clarification?.ambiguousFor;
        messagesTotal++;
        if (response.mode === 'fallback') fallbackTotal++;
        if (response.degradedReason === 'grounding_failed') groundingFailTotal++;
        latencies.push(response.usage.latencyMs);
        if (latencies.length > 50) latencies.shift();
        logger.info(
          {
            sessionIdHash: createHash('sha256').update(session.id).digest('hex').slice(0, 8),
            mode: response.mode,
            degradedReason: response.degradedReason,
            iterations: response.usage.iterations,
            toolCalls: response.toolsUsed.map((item) => item.name),
            grounding: response.grounding,
            totalMs: response.usage.latencyMs,
            inputTokens: response.usage.inputTokens,
            outputTokens: response.usage.outputTokens,
            ...timings,
          },
          'AI chat completed',
        );
        options.onDiagnostics?.({ rejectedClaims });
        return response;
      } catch (error) {
        if (options.signal.aborted)
          logger.info(
            { sessionIdHash: createHash('sha256').update(session.id).digest('hex').slice(0, 8) },
            'client_disconnected',
          );
        throw error;
      } finally {
        cleanup();
      }
    };
    return {
      run: () => (started ??= execute()),
      cancelBeforeStart: () => {
        if (!started) cleanup();
      },
    };
  }
  return {
    begin,
    delete(id: string) {
      const deleted = store.delete(id);
      if (deleted) active.get(id)?.abort(AppError.conflict('This chat session was deleted.'));
      return { id, deleted };
    },
    metrics() {
      return {
        sessions: store.size,
        messagesTotal,
        globalDailyMessages: globalDaily.count('all'),
        globalDailyRejected,
        fallbackTotal,
        groundingFailTotal,
        avgLatencyMs: latencies.length
          ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length)
          : 0,
        p95LatencyMs: percentile(latencies, 0.95),
      };
    },
  };
}

let service: ReturnType<typeof createChatService> | undefined;
export function getChatService() {
  return (service ??= createChatService({
    config: env,
    provider: getLlmProvider(),
    tools: aiTools,
  }));
}
