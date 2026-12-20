import { expect, it, vi } from 'vitest';
import type { GenerateContentParameters, GenerateContentResponse } from '@google/genai';
import { logger } from '../../../utils/logger.js';
import { env } from '../../../config/env.js';
import { createGeminiProvider } from './gemini.provider.js';
import { makeLlmProvider } from './factory.js';
import { createMockProvider } from './mock.provider.js';
import type { LlmRequest } from './types.js';

const key = 'test-key-private';
const settings = {
  key,
  model: 'gemini-test',
  timeoutMs: 1500,
  retries: 1,
  temperature: 0.3,
  maxOutputTokens: 1024,
  debug: false,
};
const request: LlmRequest = { messages: [{ role: 'user', text: 'private prompt' }] };
const generateResponse = (parts: object[], finishReason = 'STOP') =>
  ({
    candidates: [{ finishReason, content: { role: 'model', parts } }],
    usageMetadata: { promptTokenCount: 12, candidatesTokenCount: 5 },
  }) as GenerateContentResponse;

it('converts requests, preserves parallel function calls and signatures, and pairs results in one turn', async () => {
  const replies = vi.fn<(args: GenerateContentParameters) => Promise<GenerateContentResponse>>();
  const original = [
    { thought: true, text: 'private reasoning', thoughtSignature: 'thought' },
    {
      functionCall: {
        id: 'sdk1',
        name: 'getCurrentWeather',
        args: { location: { query: 'Colombo' } },
      },
      thoughtSignature: 'signed',
    },
    { functionCall: { name: 'resolveLocation', args: { query: 'Kandy' } } },
  ];
  replies
    .mockResolvedValueOnce(generateResponse(original))
    .mockResolvedValueOnce(generateResponse([{ text: 'Answer' }]));
  const provider = createGeminiProvider(settings, replies);
  const first = await provider.generate({
    ...request,
    systemInstruction: 'private instruction',
    toolMode: 'any',
    tools: [
      {
        name: 'resolveLocation',
        description: 'Resolve a place',
        parameters: { type: 'object', properties: { query: { type: 'string' } } },
      },
    ],
  });
  expect(first).toMatchObject({
    text: null,
    finishReason: 'tool_calls',
    usage: { inputTokens: 12, outputTokens: 5 },
  });
  expect(first.toolCalls[0].id).toBe('sdk1');
  expect(first.toolCalls[1].id).toEqual(expect.any(String));
  expect(replies.mock.calls[0][0].config).toMatchObject({
    systemInstruction: 'private instruction',
    toolConfig: { functionCallingConfig: { mode: 'ANY' } },
    tools: [
      {
        functionDeclarations: [
          { name: 'resolveLocation', parametersJsonSchema: { type: 'object' } },
        ],
      },
    ],
    httpOptions: { retryOptions: { attempts: 1 } },
  });
  expect(replies.mock.calls[0][0].config).not.toHaveProperty('thinkingConfig');
  await expect(
    provider.generate({
      messages: [
        ...request.messages,
        { role: 'assistant', toolCalls: first.toolCalls },
        ...first.toolCalls.map(({ id, name }) => ({
          role: 'tool' as const,
          toolCallId: id,
          name,
          result: { ok: true },
        })),
      ],
    }),
  ).resolves.toMatchObject({ text: 'Answer', finishReason: 'stop' });
  expect(replies.mock.calls[1][0].contents).toEqual([
    { role: 'user', parts: [{ text: 'private prompt' }] },
    { role: 'model', parts: original },
    {
      role: 'user',
      parts: [
        {
          functionResponse: {
            name: 'getCurrentWeather',
            id: 'sdk1',
            response: { output: { ok: true } },
          },
        },
        {
          functionResponse: {
            name: 'resolveLocation',
            id: undefined,
            response: { output: { ok: true } },
          },
        },
      ],
    },
  ]);
});

it.each(['gemini-3.8-flash', 'models/gemini-3.8-flash'])(
  'uses low thinking for %s to reduce latency within a chat turn',
  async (model) => {
    const generate = vi
      .fn<(args: GenerateContentParameters) => Promise<GenerateContentResponse>>()
      .mockResolvedValue(generateResponse([{ text: 'OK' }]));
    const provider = createGeminiProvider({ ...settings, model }, generate);

    await expect(provider.generate(request)).resolves.toMatchObject({ text: 'OK' });
    expect(generate.mock.calls[0][0].config?.thinkingConfig).toEqual({ thinkingLevel: 'LOW' });
  },
);

it('maps blocked, length and malformed responses', async () => {
  const generate = vi.fn();
  const provider = createGeminiProvider(settings, generate);
  generate.mockResolvedValueOnce(generateResponse([], 'SAFETY'));
  await expect(provider.generate(request)).rejects.toMatchObject({ code: 'AI_BLOCKED' });
  generate.mockResolvedValueOnce(generateResponse([{ text: 'Partial' }], 'MAX_TOKENS'));
  await expect(provider.generate(request)).resolves.toMatchObject({ finishReason: 'length' });
  generate.mockResolvedValueOnce(generateResponse([]));
  await expect(provider.generate(request)).rejects.toMatchObject({ code: 'AI_BAD_RESPONSE' });
});

it('bounds the full request and handles caller cancellation', async () => {
  const generate = vi.fn(() => new Promise<GenerateContentResponse>(() => undefined));
  const provider = createGeminiProvider({ ...settings, timeoutMs: 25 }, generate);
  await expect(provider.generate(request)).rejects.toMatchObject({ code: 'AI_TIMEOUT' });
  const caller = new AbortController();
  caller.abort();
  await expect(provider.generate({ ...request, signal: caller.signal })).rejects.toMatchObject({
    code: 'AI_TIMEOUT',
  });
  expect(generate).toHaveBeenCalledOnce();
});

it('honors a request-level zero retry budget', async () => {
  const generate = vi.fn().mockRejectedValue({ status: 503 });
  const provider = createGeminiProvider(settings, generate);
  await expect(provider.generate({ ...request, maxRetries: 0 })).rejects.toMatchObject({
    code: 'AI_UNAVAILABLE',
  });
  expect(generate).toHaveBeenCalledOnce();
});

it('retries network and 5xx once, only retries 429 with an explicit delay, and never logs private provider errors', async () => {
  const backendLog = vi.spyOn(logger, 'error');
  const callsLog = vi.spyOn(logger, 'info');
  try {
    const generate = vi.fn();
    const provider = createGeminiProvider(settings, generate);
    generate.mockRejectedValue({ status: 503, message: key });
    await expect(provider.generate(request)).rejects.toMatchObject({ code: 'AI_UNAVAILABLE' });
    expect(generate).toHaveBeenCalledTimes(2);
    generate
      .mockReset()
      .mockRejectedValueOnce(new TypeError('fetch failed'))
      .mockResolvedValueOnce(generateResponse([{ text: 'OK' }]));
    await expect(provider.generate(request)).resolves.toMatchObject({ text: 'OK' });
    expect(generate).toHaveBeenCalledTimes(2);
    generate.mockReset().mockRejectedValue({ status: 429 });
    await expect(provider.generate(request)).rejects.toMatchObject({ code: 'AI_RATE_LIMITED' });
    expect(generate).toHaveBeenCalledOnce();
    generate
      .mockReset()
      .mockRejectedValue(
        Object.assign(new Error('{"error":{"details":[{"retryDelay":"42s"}]}}'), { status: 429 }),
      );
    await expect(provider.generate(request)).rejects.toMatchObject({
      code: 'AI_RATE_LIMITED',
      details: { retryAfterSeconds: 42 },
    });
    expect(generate).toHaveBeenCalledOnce();
    for (const status of [400, 401, 403]) {
      generate
        .mockReset()
        .mockRejectedValue(Object.assign(new Error('private upstream error ' + key), { status }));
      const error = await provider.generate(request).catch((failure: unknown) => failure);
      expect(error).toMatchObject({
        code: 'AI_UNAVAILABLE',
        message: 'The AI provider is unavailable.',
      });
      expect(JSON.stringify(error)).not.toContain(key);
      expect(generate).toHaveBeenCalledOnce();
    }
    expect(backendLog).toHaveBeenCalledTimes(2);
    expect(JSON.stringify([...backendLog.mock.calls, ...callsLog.mock.calls])).not.toMatch(
      /test-key-private|private prompt|private upstream error/,
    );
  } finally {
    backendLog.mockRestore();
    callsLog.mockRestore();
  }
});

it('provides a scripted mock, demo mock and unavailable provider', async () => {
  const mock = createMockProvider([
    {
      match: (r) => r.messages.length === 1,
      response: { text: 'Done', toolCalls: [], finishReason: 'stop' },
    },
  ]);
  await expect(mock.generate(request)).resolves.toMatchObject({ text: 'Done' });
  expect(mock.requests).toEqual([request]);
  await expect(mock.generate(request)).rejects.toMatchObject({ code: 'AI_BAD_RESPONSE' });
  const unconfigured = makeLlmProvider({
    ...env,
    LLM_PROVIDER: 'gemini',
    GEMINI_API_KEY: undefined,
  });
  expect(unconfigured.isConfigured()).toBe(false);
  await expect(unconfigured.generate(request)).rejects.toMatchObject({ code: 'AI_UNAVAILABLE' });
  const demo = makeLlmProvider({ ...env, LLM_PROVIDER: 'mock' });
  const response = await demo.generate(request);
  expect(response.toolCalls[0]).toMatchObject({
    name: 'getCurrentWeather',
    args: { location: { query: 'Colombo' } },
  });
  await expect(
    demo.generate({
      messages: [
        { role: 'tool', toolCallId: 'mock-colombo', name: 'getCurrentWeather', result: {} },
      ],
    }),
  ).resolves.toMatchObject({ finishReason: 'stop' });
});
