import { afterEach, expect, it, vi } from 'vitest';
import { answer } from '@/test/fixtures/chat/fixtures';
import type { ChatRequest } from '@/types/chat';
import { parseSseChunks, streamChatMessage } from './chat-stream';

const encode = (value: string) => new TextEncoder().encode(value);
const request: ChatRequest = { message: 'Colombo forecast', context: { unit: 'celsius' } };
const headers = { 'Content-Type': 'text/event-stream' };
const final = 'event: final\ndata: ' + JSON.stringify(answer);
const envelope = {
  success: false,
  requestId: 'test-id',
  error: { code: 'RATE_LIMITED', message: 'Wait', details: { retryAfterSeconds: 12 } },
};

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
it('decodes byte-by-byte UTF-8, split CRLF, heartbeat comments, multiline data and a final without a blank line', () => {
  const value =
    ':heartbeat\r\n\r\nevent: status\r\ndata: 17°C 🌧️\r\ndata: next line\r\n\r\n' + final;
  const chunks = Array.from(encode(value), (byte) => Uint8Array.of(byte));
  expect(parseSseChunks(chunks).frames()).toEqual([
    { event: 'status', data: '17°C 🌧️\nnext line' },
    { event: 'final', data: JSON.stringify(answer) },
  ]);
});
it('validates the events and returns the final result', async () => {
  const onEvent = vi.fn();
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      new Response('event: status\ndata: {"phase":"thinking","label":"Thinking"}\n\n' + final, {
        headers,
      }),
    ),
  );
  await expect(streamChatMessage(request, { onEvent })).resolves.toEqual(answer);
  expect(onEvent.mock.calls.map(([event]) => event.event)).toEqual(['status', 'final']);
});
it.each([400, 404, 409, 429, 503])('reads a pre-stream JSON error (%s)', async (status) => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(envelope, { status })));
  await expect(streamChatMessage(request)).rejects.toMatchObject({
    status,
    requestId: 'test-id',
    retryAfterSeconds: 12,
  });
});
it('reads an error event and rejects a stream cut off before the final', async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(
      new Response('event: error\ndata: ' + JSON.stringify(envelope), { headers }),
    )
    .mockResolvedValueOnce(new Response(': ping\n\n', { headers }));
  vi.stubGlobal('fetch', fetch);
  await expect(streamChatMessage(request)).rejects.toMatchObject({
    status: 429,
    code: 'RATE_LIMITED',
    retryAfterSeconds: 12,
  });
  await expect(streamChatMessage(request)).rejects.toMatchObject({ code: 'NETWORK_ERROR' });
});
it('treats caller cancellation as an abort, including a stalled stream', async () => {
  const controller = new AbortController();
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(new Response(new ReadableStream(), { headers })),
  );
  const result = streamChatMessage(request, { signal: controller.signal });
  await Promise.resolve();
  controller.abort();
  await expect(result).rejects.toMatchObject({ code: 'ABORTED' });
});
it('enforces the 40 second deadline even when heartbeats arrive', async () => {
  vi.useFakeTimers();
  let stream!: ReadableStreamDefaultController<Uint8Array>;
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      new Response(
        new ReadableStream<Uint8Array>({
          start(controller) {
            stream = controller;
          },
        }),
        { headers },
      ),
    ),
  );
  const result = expect(streamChatMessage(request)).rejects.toMatchObject({ code: 'TIMEOUT' });
  await vi.advanceTimersByTimeAsync(35_000);
  stream.enqueue(encode(': heartbeat\n\n'));
  await vi.advanceTimersByTimeAsync(5_000);
  await result;
});
it('falls back to the normal endpoint when streaming bodies are unavailable', async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(new Response(null, { headers }))
    .mockResolvedValueOnce(Response.json({ success: true, data: answer }));
  vi.stubGlobal('fetch', fetch);
  await expect(streamChatMessage(request)).resolves.toEqual(answer);
  expect(fetch.mock.calls[1][0]).toMatch(/\/api\/ai\/chat$/);
});
it('rejects malformed payloads as unexpected responses', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(new Response('event: final\ndata: {}', { headers })),
  );
  await expect(streamChatMessage(request)).rejects.toMatchObject({ code: 'INVALID_RESPONSE' });
});
