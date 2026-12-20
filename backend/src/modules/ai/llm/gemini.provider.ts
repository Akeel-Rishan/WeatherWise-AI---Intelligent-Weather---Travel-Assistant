import { randomUUID } from 'node:crypto';
import { setTimeout as pause } from 'node:timers/promises';
import type {
  FunctionCallingConfigMode,
  Content,
  GenerateContentParameters,
  GenerateContentResponse,
  GoogleGenAI,
  Part,
  ThinkingLevel,
} from '@google/genai';

import { AppError } from '../../../utils/AppError.js';
import { logger } from '../../../utils/logger.js';
import { llmBadResponse, llmBlocked, llmTimeout, mapProviderError } from './errors.js';
import { toGeminiSchema } from './schema-convert.js';
import type { LlmMessage, LlmProvider, LlmRequest, LlmResponse, ToolCall } from './types.js';

type Options = {
  key: string;
  model: string;
  timeoutMs: number;
  retries: number;
  temperature: number;
  maxOutputTokens: number;
  debug: boolean;
};
type Generate = GoogleGenAI['models']['generateContent'];
const modes = {
  auto: 'AUTO' as FunctionCallingConfigMode,
  none: 'NONE' as FunctionCallingConfigMode,
  any: 'ANY' as FunctionCallingConfigMode,
};
const blocked = new Set([
  'SAFETY',
  'RECITATION',
  'BLOCKLIST',
  'PROHIBITED_CONTENT',
  'SPII',
  'IMAGE_SAFETY',
  'IMAGE_PROHIBITED_CONTENT',
  'IMAGE_RECITATION',
]);

function withSignal<T>(task: () => Promise<T>, signal: AbortSignal) {
  if (signal.aborted) return Promise.reject(llmTimeout());
  return new Promise<T>((resolve, reject) => {
    const abort = () => reject(llmTimeout());
    signal.addEventListener('abort', abort, { once: true });
    void Promise.resolve()
      .then(task)
      .then(resolve, reject)
      .finally(() => signal.removeEventListener('abort', abort));
  });
}

export function createGeminiProvider(options: Options, mockGenerate?: Generate): LlmProvider {
  let client: Promise<GoogleGenAI> | undefined;
  // Replaying the original parts keeps opaque Gemini signatures and parallel call order intact.
  // Weak keys keep this private to a caller's retained tool-call objects.
  const turns = new WeakMap<ToolCall, Part[]>();
  const opaqueTurns = new WeakMap<
    object,
    { parts: Part[]; ids: Map<string, string | undefined> }
  >();
  const providerIds = new WeakMap<ToolCall, string | undefined>();
  const logModel = options.model.replaceAll(options.key, '[redacted]');
  const useLowThinking = options.model.replace(/^models\//, '') === 'gemini-3.8-flash';

  function contents(messages: LlmMessage[]): Content[] {
    const output: Content[] = [];
    const callIds = new Map<string, string | undefined>();
    let resultTurn: Content | undefined;
    for (const message of messages) {
      if (message.role === 'tool') {
        const part = {
          functionResponse: {
            name: message.name,
            id: callIds.get(message.toolCallId),
            response: { output: message.result },
          },
        };
        if (resultTurn) resultTurn.parts?.push(part);
        else {
          resultTurn = { role: 'user', parts: [part] };
          output.push(resultTurn);
        }
        continue;
      }
      resultTurn = undefined;
      if (message.role === 'user') {
        output.push({ role: 'user', parts: [{ text: message.text }] });
        continue;
      }
      const calls = message.toolCalls ?? [];
      const opaque =
        typeof message.providerData === 'object' && message.providerData !== null
          ? opaqueTurns.get(message.providerData)
          : undefined;
      for (const call of calls)
        callIds.set(
          call.id,
          opaque?.ids.has(call.id)
            ? opaque.ids.get(call.id)
            : providerIds.has(call)
              ? providerIds.get(call)
              : call.id,
        );
      const original = opaque?.parts ?? (calls[0] && turns.get(calls[0]));
      const parts = original ?? [
        ...(message.text ? [{ text: message.text }] : []),
        ...calls.map(({ id, name, args }) => ({
          functionCall: {
            id,
            name,
            args:
              args && typeof args === 'object' && !Array.isArray(args)
                ? Object.fromEntries(Object.entries(args))
                : {},
          },
        })),
      ];
      if (parts.length) output.push({ role: 'model', parts });
    }
    return output;
  }

  function decode(result: GenerateContentResponse): LlmResponse {
    const candidate = result?.candidates?.[0];
    const reason = candidate?.finishReason;
    const promptBlock = result?.promptFeedback?.blockReason;
    if (
      (promptBlock && promptBlock !== 'BLOCKED_REASON_UNSPECIFIED') ||
      (reason && blocked.has(reason))
    )
      throw llmBlocked();
    if (reason && !['STOP', 'MAX_TOKENS', 'FINISH_REASON_UNSPECIFIED'].includes(reason))
      throw llmBadResponse();
    const parts = candidate?.content?.parts ?? [];
    const toolCalls = parts.flatMap((part) => {
      if (!part.functionCall) return [];
      const { name, id, args = {} } = part.functionCall;
      if (!name || !args || typeof args !== 'object' || Array.isArray(args)) throw llmBadResponse();
      const call: ToolCall = { id: id ?? randomUUID(), name, args };
      turns.set(call, parts);
      providerIds.set(call, id);
      return [call];
    });
    if (new Set(toolCalls.map((call) => call.id)).size !== toolCalls.length) throw llmBadResponse();
    const text =
      parts
        .filter((part) => !part.thought)
        .map((part) => part.text ?? '')
        .join('')
        .trim() || null;
    if (!text && !toolCalls.length && reason !== 'MAX_TOKENS') throw llmBadResponse();
    const usage = result.usageMetadata;
    const providerData = toolCalls.length ? Object.freeze({}) : undefined;
    if (providerData)
      opaqueTurns.set(providerData, {
        parts,
        ids: new Map(toolCalls.map((call) => [call.id, providerIds.get(call)])),
      });
    return {
      text,
      toolCalls,
      ...(providerData ? { providerData } : {}),
      finishReason: reason === 'MAX_TOKENS' ? 'length' : toolCalls.length ? 'tool_calls' : 'stop',
      usage: usage
        ? {
            inputTokens: usage.promptTokenCount ?? 0,
            outputTokens: usage.candidatesTokenCount ?? 0,
          }
        : undefined,
    };
  }

  async function send(request: LlmRequest, signal: AbortSignal, deadline: number) {
    const declarations = request.tools?.map(({ name, description, parameters }) => ({
      name,
      description,
      parametersJsonSchema: toGeminiSchema(parameters),
    }));
    const conversation = contents(request.messages);
    for (let attempt = 0; ; attempt++) {
      let retryAfter: string | null = null;
      const parameters: GenerateContentParameters = {
        model: options.model,
        contents: conversation,
        config: {
          systemInstruction: request.systemInstruction,
          temperature: request.temperature ?? options.temperature,
          maxOutputTokens: request.maxOutputTokens ?? options.maxOutputTokens,
          ...(useLowThinking ? { thinkingConfig: { thinkingLevel: 'LOW' as ThinkingLevel } } : {}),
          abortSignal: signal,
          httpOptions: {
            timeout: Math.max(1, Math.ceil(deadline - performance.now())),
            retryOptions: { attempts: 1 },
            fetch: async (input, init) => {
              const response = await fetch(input, init);
              retryAfter = response.headers.get('Retry-After');
              return response;
            },
          },
          tools: declarations?.length ? [{ functionDeclarations: declarations }] : undefined,
          toolConfig: declarations?.length
            ? { functionCallingConfig: { mode: modes[request.toolMode ?? 'auto'] } }
            : undefined,
        },
      };
      try {
        const invoke = async () => {
          signal.throwIfAborted();
          if (mockGenerate) return mockGenerate(parameters);
          client ??= import('@google/genai').then(
            ({ GoogleGenAI }) => new GoogleGenAI({ apiKey: options.key, vertexai: false }),
          );
          const sdk = await client;
          signal.throwIfAborted();
          return sdk.models.generateContent(parameters);
        };
        return decode(await withSignal(invoke, signal));
      } catch (failure) {
        const mapped = mapProviderError(failure, retryAfter);
        if (mapped.auth)
          logger.error(
            { provider: 'gemini', model: logModel, status: mapped.status },
            'Gemini authentication or permission failure',
          );
        if (signal.aborted) throw llmTimeout();
        const backoff = (mapped.delay ?? 0) * 1000 + 100 + Math.floor(Math.random() * 150);
        if (
          !mapped.retry ||
          attempt >= (request.maxRetries ?? options.retries) ||
          performance.now() + backoff >= deadline
        )
          throw mapped.error;
        try {
          await pause(backoff, undefined, { signal });
        } catch {
          throw llmTimeout();
        }
      }
    }
  }

  return {
    name: 'gemini',
    model: logModel,
    isConfigured: () => true,
    async generate(request) {
      const started = performance.now();
      const timeout = AbortSignal.timeout(options.timeoutMs);
      const signal = request.signal ? AbortSignal.any([timeout, request.signal]) : timeout;
      let response: LlmResponse | undefined;
      let finishReason: LlmResponse['finishReason'] = 'error';
      try {
        response = await send(request, signal, started + options.timeoutMs);
        finishReason = response.finishReason;
        if (options.debug) {
          const excerpts = [
            request.systemInstruction,
            ...request.messages.flatMap((message) => ('text' in message ? [message.text] : [])),
            response.text,
          ];
          const preview = excerpts
            .filter(Boolean)
            .join(' ')
            .replaceAll(options.key, '[redacted]')
            .slice(0, 200);
          logger.debug({ provider: 'gemini', preview }, 'LLM debug excerpt');
        }
        return response;
      } catch (error) {
        if (error instanceof AppError && error.code === 'AI_BLOCKED') finishReason = 'blocked';
        throw error instanceof AppError ? error : llmBadResponse();
      } finally {
        logger.info(
          {
            provider: 'gemini',
            model: logModel,
            latencyMs: Math.round(performance.now() - started),
            finishReason,
            usage: response?.usage,
            toolCallCount: response?.toolCalls.length ?? 0,
          },
          'LLM call completed',
        );
      }
    },
  };
}
