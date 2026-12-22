import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import request from 'supertest';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { env } from '../../../config/env.js';
import { createApp } from '../../../app.js';
import { createMockProvider } from '../llm/mock.provider.js';
import type { LlmProvider } from '../llm/types.js';
import type { ToolResult } from '../tools/types.js';
import { createChatService, getChatService } from './chat.service.js';
import { createSessionStore } from './session-store.js';
import { openEventStream } from './sse.js';
import type { ChatTools } from './tool-runner.js';
import type { Response } from 'express';

vi.mock('./chat.service.js', async (original) => ({
  ...(await original<typeof import('./chat.service.js')>()),
  getChatService: vi.fn(),
}));
const { queryRaw } = vi.hoisted(() => ({ queryRaw: vi.fn() }));
vi.mock('../../../db/prisma.js', () => ({ prisma: { $queryRaw: queryRaw } }));

const now = () => new Date('2026-12-19T03:00:00.000Z');
const reply = { text: 'Cloudy weather may return.', toolCalls: [], finishReason: 'stop' as const };
const selected = {
  message: 'Current weather please',
  context: {
    unit: 'celsius',
    selectedLocation: {
      name: 'Colombo',
      latitude: 6.9271,
      longitude: 79.8612,
      timezone: 'Asia/Colombo',
    },
  },
};
let store: ReturnType<typeof createSessionStore>;
function appWith(
  provider: LlmProvider = createMockProvider(() => reply),
  settings: Partial<typeof env> = {},
  execute: ChatTools['execute'] = vi.fn(async (): Promise<ToolResult> => ({
    ok: true,
    data: { temperature: 29.6 },
    meta: { sources: ['Open-Meteo'] },
  })),
) {
  const service = createChatService({
    config: { ...env, ...settings },
    provider,
    now,
    store,
    tools: {
      list: () => [
        { name: 'getCurrentWeather', description: 'Read data', parameters: { type: 'object' } },
      ],
      execute,
    },
  });
  vi.mocked(getChatService).mockReturnValue(service);
  return { app: createApp(), service };
}
beforeEach(() => {
  store = createSessionStore({ ttlMs: 10_000, maxSessions: 200, now: () => now().getTime() });
  vi.clearAllMocks();
});
afterEach(() => {
  store.dispose();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

it('uses the disabled fallback without consulting the model', async () => {
  const generate = vi.fn(async () => reply);
  const { app } = appWith(
    {
      name: 'mock',
      model: 'test',
      isConfigured: () => true,
      generate,
    },
    { AI_ENABLED: false, AI_FALLBACK_ENABLED: false },
  );
  const response = await request(app).post('/api/ai/chat').send(selected).expect(200);
  expect(response.body.data.mode).toBe('fallback');
  expect(generate).not.toHaveBeenCalled();
});

it('enforces a process-wide chat cap across two trusted client addresses', async () => {
  const proxy = env.TRUST_PROXY;
  env.TRUST_PROXY = 1;
  let system: ReturnType<typeof appWith>;
  try {
    system = appWith(undefined, { AI_DAILY_MESSAGE_CAP: 3, AI_GLOBAL_DAILY_MESSAGE_CAP: 1 });
  } finally {
    env.TRUST_PROXY = proxy;
  }
  const submit = (ip: string) =>
    request(system.app).post('/api/ai/chat').set('X-Forwarded-For', ip).send(selected);
  await submit('198.51.100.25').expect(200);
  const capped = await submit('198.51.100.26').expect(429).expect('Retry-After', '75600');
  expect(capped.body.error.message).toBe(
    'The assistant has reached its daily limit. Weather data is still available.',
  );
  expect(system.service.metrics()).toMatchObject({
    globalDailyMessages: 1,
    globalDailyRejected: 1,
  });
});

it('accepts chat requests, persists a session, resets unknown ids, and deletes idempotently', async () => {
  const { app, service } = appWith();
  const first = await request(app).post('/api/ai/chat').send(selected).expect(200);
  const { sessionId } = first.body.data;
  expect(first.headers['cache-control']).toBe('no-store');
  expect(first.body.data).toMatchObject({
    sessionReset: false,
    turn: 1,
    mode: 'ai',
    reply: { text: reply.text },
  });
  await request(app)
    .post('/api/ai/chat')
    .send({ ...selected, sessionId })
    .expect(200)
    .expect(({ body }) => {
      expect(body.data).toMatchObject({ sessionId, turn: 2, sessionReset: false });
    });
  expect(service.metrics()).toMatchObject({ sessions: 1, messagesTotal: 2 });
  await request(app)
    .delete('/api/ai/sessions/' + sessionId)
    .expect(200, { success: true, data: { id: sessionId, deleted: true } });
  await request(app)
    .delete('/api/ai/sessions/' + sessionId)
    .expect(200, { success: true, data: { id: sessionId, deleted: false } });
  await request(app)
    .post('/api/ai/chat')
    .send({ ...selected, sessionId })
    .expect(200)
    .expect(({ body }) => {
      expect(body.data).toMatchObject({ turn: 1, sessionReset: true });
      expect(body.data.sessionId).not.toBe(sessionId);
    });
});
it.each([
  { unused: true },
  { message: 'x'.repeat(1001) },
  { message: '\u202e ' },
  { sessionId: 'invalid' },
  { context: { unit: 'kelvin' } },
  { context: { selectedLocation: { name: 'Point', latitude: 100, longitude: 0 } } },
  { locationChoice: { name: 'Unsolicited', latitude: 7, longitude: 80 } },
])('rejects invalid input before opening SSE: %o', async (patch) => {
  const { app } = appWith();
  const received = await request(app)
    .post('/api/ai/chat/stream')
    .send({ ...selected, ...patch })
    .expect(400);
  expect(received.headers['content-type']).toMatch(/json/);
  expect(received.body).toMatchObject({ success: false, error: { code: 'VALIDATION_ERROR' } });
});

it('returns a daily UTC reset delay, enforces turn cap, and layers an IP rate limit', async () => {
  let fixture = appWith(undefined, { AI_DAILY_MESSAGE_CAP: 1 });
  await request(fixture.app).post('/api/ai/chat').send(selected).expect(200);
  await request(fixture.app)
    .post('/api/ai/chat')
    .send(selected)
    .expect(429)
    .expect('Retry-After', '75600')
    .expect(({ body }) => {
      expect(body.error).toMatchObject({
        code: 'RATE_LIMITED',
        details: { retryAfterSeconds: 75_600 },
      });
    });
  fixture = appWith(undefined, { AI_MAX_TURNS_PER_SESSION: 1 });
  const first = await request(fixture.app).post('/api/ai/chat').send(selected).expect(200);
  await request(fixture.app)
    .post('/api/ai/chat')
    .send({ ...selected, sessionId: first.body.data.sessionId })
    .expect(400);
  fixture = appWith();
  for (let index = 0; index < 10; index++)
    await request(fixture.app).post('/api/ai/chat').send(selected).expect(200);
  await request(fixture.app).post('/api/ai/chat').send(selected).expect(429);
});

it('opens and finishes a stream, and documents the API', async () => {
  const { app } = appWith();
  const result = await request(app).post('/api/ai/chat/stream').send(selected).expect(200);
  expect(result.headers['content-type']).toMatch(/text\/event-stream; charset=utf-8/);
  expect(result.headers['x-accel-buffering']).toBe('no');
  expect(result.headers['cache-control']).toMatch(/no-transform/);
  expect(result.text.match(/^event: \w+/gm)).toEqual([
    'event: session',
    'event: status',
    'event: status',
    'event: final',
  ]);
  const docs = await request(app).get('/api/docs.json').expect(200);
  expect(Object.keys(docs.body.paths)).toEqual(
    expect.arrayContaining(['/api/ai/chat', '/api/ai/chat/stream', '/api/ai/sessions/{id}']),
  );
  vi.mocked(getChatService).mockImplementation(() => {
    throw new Error('AI down');
  });
  queryRaw.mockResolvedValue([{ '?column?': 1 }]);
  await request(app).get('/api/health/ready').expect(200);
});

it('writes SSE heartbeats and removes the timer on close', () => {
  vi.useFakeTimers();
  const res = {
    status: vi.fn().mockReturnThis(),
    set: vi.fn().mockReturnThis(),
    flushHeaders: vi.fn(),
    write: vi.fn(),
    end: vi.fn(),
    destroyed: false,
    writableEnded: false,
  } as unknown as Response;
  const stream = openEventStream(res);
  vi.advanceTimersByTime(15_000);
  expect(res.write).toHaveBeenCalledExactlyOnceWith(': heartbeat\n\n');
  stream.close();
  vi.advanceTimersByTime(15_000);
  expect(res.write).toHaveBeenCalledOnce();
});

it('sends an error envelope as an event after headers when fallback is disabled', async () => {
  const provider = createMockProvider(() => {
    throw new Error('private failure');
  });
  const { app } = appWith(provider, { AI_FALLBACK_ENABLED: false });
  const result = await request(app).post('/api/ai/chat/stream').send(selected).expect(200);
  expect(result.text).toContain('event: error');
  expect(result.text).toContain('"code":"INTERNAL_ERROR"');
  expect(result.text).not.toContain('private failure');
});

it('rejects concurrent work before SSE, aborts the tool on disconnect, and releases both protections', async () => {
  const provider = createMockProvider([
    {
      response: {
        text: null,
        finishReason: 'tool_calls',
        toolCalls: [
          { id: 'call', name: 'getCurrentWeather', args: { location: { query: 'here' } } },
        ],
      },
    },
    { response: reply },
  ]);
  let toolStarted: () => void = () => undefined;
  let toolAborted: () => void = () => undefined;
  const started = new Promise<void>((resolve) => {
    toolStarted = resolve;
  });
  const aborted = new Promise<void>((resolve) => {
    toolAborted = resolve;
  });
  const execute = vi.fn(
    async (_name: string, _args: unknown, ctx: { signal?: AbortSignal }): Promise<ToolResult> => {
      toolStarted();
      return new Promise((_, reject) =>
        ctx.signal?.addEventListener(
          'abort',
          () => {
            toolAborted();
            reject(new Error('Cancelled'));
          },
          { once: true },
        ),
      );
    },
  );
  const { app } = appWith(provider, { AI_MAX_CONCURRENT_LLM: 1 }, execute);
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const controller = new AbortController();
  try {
    const url = 'http://127.0.0.1:' + (server.address() as AddressInfo).port + '/api/ai/chat';
    const response = await fetch(url + '/stream', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(selected),
      signal: controller.signal,
    });
    const reader = response.body!.getReader();
    const chunk = await reader.read();
    const sessionId = /"sessionId":"([^"]+)"/.exec(new TextDecoder().decode(chunk.value))?.[1];
    expect(sessionId).toBeTruthy();
    await started;
    await request(server)
      .post('/api/ai/chat/stream')
      .send({ ...selected, sessionId })
      .expect(409);
    await request(server).post('/api/ai/chat/stream').send(selected).expect(503);
    controller.abort();
    await aborted;
    await vi.waitFor(() => expect(store.get(sessionId!)?.busy).toBe(false));
    await request(server)
      .post('/api/ai/chat')
      .send({ ...selected, sessionId })
      .expect(200)
      .expect(({ body }) => {
        expect(body.data.turn).toBe(1);
      });
  } finally {
    controller.abort();
    server.closeAllConnections();
    server.close();
  }
});
