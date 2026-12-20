import { z } from 'zod';

import { logger } from '../../../utils/logger.js';
import { llmBadResponse, llmTimeout } from './errors.js';
import type { LlmProvider, LlmRequest, LlmResponse } from './types.js';

type Handler = (request: LlmRequest) => LlmResponse | Promise<LlmResponse>;
type Step = { match?: (request: LlmRequest) => boolean; response: LlmResponse | Error | Handler };

export function createMockProvider(script: Step[] | Handler, recordRequests = true) {
  const requests: LlmRequest[] = [];
  let position = 0;
  const provider: LlmProvider = {
    name: 'mock',
    model: 'weatherwise-demo',
    isConfigured: () => true,
    async generate(request) {
      if (recordRequests) requests.push(request);
      const started = performance.now();
      let outcome: LlmResponse | undefined;
      try {
        if (request.signal?.aborted) throw llmTimeout();
        const step = typeof script === 'function' ? undefined : script[position];
        if (typeof script !== 'function') {
          if (!step || (step.match && !step.match(request))) throw llmBadResponse();
          position++;
        }
        const response = typeof script === 'function' ? script : step?.response;
        if (response instanceof Error) throw response;
        if (!response) throw llmBadResponse();
        outcome =
          typeof response === 'function' ? await response(request) : structuredClone(response);
        if (request.signal?.aborted) throw llmTimeout();
        return outcome;
      } finally {
        logger.info(
          {
            provider: 'mock',
            model: 'weatherwise-demo',
            latencyMs: Math.round(performance.now() - started),
            finishReason: outcome?.finishReason ?? 'error',
            usage: outcome?.usage,
            toolCallCount: outcome?.toolCalls.length ?? 0,
          },
          'LLM call completed',
        );
      }
    },
  };
  return { ...provider, requests };
}

const demoWeather = z.object({
  ok: z.literal(true),
  data: z.object({ temperature: z.number(), condition: z.object({ label: z.string() }) }),
  meta: z.object({ units: z.object({ temperature: z.enum(['°C', '°F']) }) }),
});

export function createDemoProvider(): LlmProvider {
  return createMockProvider((request) => {
    const tool = request.messages.at(-1);
    if (tool?.role === 'tool') {
      const { data } = demoWeather.safeParse(tool.result);
      const text = data
        ? `Colombo is ${data.data.temperature}${data.meta.units.temperature} with ${data.data.condition.label.toLowerCase()}.`
        : 'The Colombo weather lookup needs more information or did not return weather.';
      return { text, toolCalls: [], finishReason: 'stop' };
    }
    return {
      text: null,
      toolCalls: [
        { id: 'mock-colombo', name: 'getCurrentWeather', args: { location: { query: 'Colombo' } } },
      ],
      finishReason: 'tool_calls',
    };
  }, false);
}
