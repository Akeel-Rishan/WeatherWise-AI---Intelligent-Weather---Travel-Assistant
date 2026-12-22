import { apiUrl, readApiError, readApiJson } from '@/lib/api';
import { backendWarmup, ensureBackendReady } from '@/lib/backend-warmup';
import { isAborted } from '@/lib/errors';
import { ApiError } from '@/types/api';
import { chatEventSchema, type ChatEvent, type ChatRequest } from '@/types/chat';
import { chatRequestInit, sendChatMessage } from './chat';

type Frame = { event: string; data: string };
export function parseSseChunks(chunks: Iterable<Uint8Array> = []) {
  const decoder = new TextDecoder();
  let buffer = '',
    event = '',
    data: string[] = [];
  function consume(last = false) {
    const frames: Frame[] = [];
    const dispatch = () => {
      if (data.length) frames.push({ event: event || 'message', data: data.join('\n') });
      event = '';
      data = [];
    };
    function line(value: string) {
      if (!value) {
        dispatch();
        return;
      }
      if (value.startsWith(':')) return;
      const colon = value.indexOf(':');
      const key = colon < 0 ? value : value.slice(0, colon);
      const field = colon < 0 ? '' : value.slice(colon + 1).replace(/^ /, '');
      if (key === 'event') event = field;
      if (key === 'data') data.push(field);
    }
    let start = 0;
    for (let i = 0; i < buffer.length; i++) {
      if (buffer[i] !== '\r' && buffer[i] !== '\n') continue;
      if (buffer[i] === '\r' && i === buffer.length - 1 && !last) break;
      line(buffer.slice(start, i));
      if (buffer[i] === '\r' && buffer[i + 1] === '\n') i++;
      start = i + 1;
    }
    buffer = buffer.slice(start);
    if (last) {
      if (buffer) line(buffer);
      buffer = '';
      dispatch();
    }
    return frames;
  }
  const parser = {
    push(chunk: Uint8Array) {
      buffer += decoder.decode(chunk, { stream: true });
      return consume();
    },
    finish() {
      buffer += decoder.decode();
      return consume(true);
    },
  };
  const initial = [...chunks].flatMap((chunk) => parser.push(chunk));
  return { ...parser, frames: () => [...initial, ...parser.finish()] };
}

const statusFor: Record<string, number> = {
  VALIDATION_ERROR: 400,
  BAD_REQUEST: 400,
  NOT_FOUND: 404,
  CONFLICT: 409,
  RATE_LIMITED: 429,
  AI_RATE_LIMITED: 429,
  AI_BLOCKED: 422,
  AI_BAD_RESPONSE: 502,
  AI_UNAVAILABLE: 503,
  SERVICE_UNAVAILABLE: 503,
  AI_TIMEOUT: 504,
  INTERNAL_ERROR: 500,
};
const invalid = () =>
  new ApiError({ code: 'INVALID_RESPONSE', message: 'Unexpected response from server' });
function parseFrame(frame: Frame) {
  let data: unknown;
  try {
    data = JSON.parse(frame.data);
  } catch {
    throw invalid();
  }
  const result = chatEventSchema.safeParse({ event: frame.event, data });
  if (!result.success) throw invalid();
  return result.data;
}
export async function streamChatMessage(
  body: ChatRequest,
  { signal, onEvent }: { signal?: AbortSignal; onEvent?: (event: ChatEvent) => void } = {},
) {
  const controller = new AbortController();
  const cancel = () => controller.abort();
  let idle: ReturnType<typeof setTimeout> | undefined;
  let hard: ReturnType<typeof setTimeout> | undefined;
  const watch = () => {
    clearTimeout(idle);
    idle = setTimeout(cancel, 45_000);
  };
  let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
  const stopReader = () => {
    if (reader) void reader.cancel().catch(() => undefined);
  };
  controller.signal.addEventListener('abort', stopReader, { once: true });
  signal?.addEventListener('abort', cancel, { once: true });
  try {
    const warmup = ensureBackendReady({ signal });
    if (warmup) await warmup;
    signal?.throwIfAborted();
    hard = setTimeout(cancel, 40_000);
    watch();
    const init = chatRequestInit(body);
    const response = await fetch(apiUrl + '/api/ai/chat/stream', {
      ...init,
      headers: { ...init.headers, Accept: 'text/event-stream' },
      signal: controller.signal,
    });
    controller.signal.throwIfAborted();
    if (
      !response.ok ||
      !response.headers.get('Content-Type')?.toLowerCase().startsWith('text/event-stream')
    ) {
      throw readApiError(response, await readApiJson(response, controller.signal));
    }
    backendWarmup.succeeded();
    if (!response.body?.getReader)
      return await sendChatMessage(body, { signal: controller.signal });
    reader = response.body.getReader();
    const parser = parseSseChunks();
    for (;;) {
      const { done, value } = await reader.read();
      if (value?.length) watch();
      controller.signal.throwIfAborted();
      const frames = done ? parser.finish() : parser.push(value);
      for (const frame of frames) {
        const item = parseFrame(frame);
        if (item.event === 'error') {
          throw readApiError(
            new Response(null, {
              status: item.data.status ?? statusFor[item.data.error.code] ?? 500,
              headers: response.headers,
            }),
            item.data,
          );
        }
        onEvent?.(item);
        if (item.event === 'final') return item.data;
      }
      if (done)
        throw new ApiError({
          code: 'NETWORK_ERROR',
          message: 'The reply ended before it was complete.',
        });
    }
  } catch (error) {
    if (signal?.aborted || (isAborted(error) && !controller.signal.aborted))
      throw new ApiError({ code: 'ABORTED', message: 'Request canceled' });
    if (controller.signal.aborted)
      throw new ApiError({ code: 'TIMEOUT', message: 'The assistant took too long to respond.' });
    if (error instanceof ApiError) throw error;
    throw new ApiError({ code: 'NETWORK_ERROR', message: "Can't reach WeatherWise" });
  } finally {
    clearTimeout(hard);
    clearTimeout(idle);
    signal?.removeEventListener('abort', cancel);
    controller.signal.removeEventListener('abort', stopReader);
    if (reader) {
      void reader.cancel().catch(() => undefined);
      reader.releaseLock();
    }
  }
}
