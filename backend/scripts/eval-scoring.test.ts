import { expect, it } from 'vitest';
import { scoreEval, checkCase } from './eval-scoring.js';
import { createMockProvider } from '../src/modules/ai/llm/mock.provider.js';
import { env } from '../src/config/env.js';
import { createChatService } from '../src/modules/ai/chat/chat.service.js';

it('scores only checkable AI responses and reports fallback, percentiles and expectations', async () => {
  const provider = createMockProvider([
    {
      response: {
        text: null,
        finishReason: 'tool_calls',
        toolCalls: [
          { id: '1', name: 'getCurrentWeather', args: { location: { query: 'Colombo' } } },
        ],
      },
    },
    { response: { text: 'The temperature is 28°C.', finishReason: 'stop', toolCalls: [] } },
    { response: { text: 'Which place do you mean?', finishReason: 'stop', toolCalls: [] } },
  ]);
  const service = createChatService({
    config: env,
    provider,
    tools: {
      list: () => [
        {
          name: 'getCurrentWeather',
          description: 'Current weather',
          parameters: { type: 'object' },
        },
      ],
      async execute() {
        return { ok: true, data: { temperature: 28 }, meta: { sources: [] } };
      },
    },
  });
  const send = (message: string) =>
    service.begin({ message }, { ip: 'eval', signal: new AbortController().signal }).run();
  const measured = await send('Weather in Colombo?');
  const qualitative = await send('What do you need?');
  expect(
    checkCase([measured], { toolsInclude: ['getCurrentWeather'], clarification: false }),
  ).toEqual([]);
  expect(checkCase([qualitative], { toolsInclude: ['getHourlyForecast'] })).toEqual([
    'Missing tool getHourlyForecast',
  ]);
  const score = scoreEval([
    { category: 'current', passed: true, turns: [measured, qualitative] },
    {
      category: 'outage',
      passed: false,
      turns: [{ ...measured, mode: 'fallback', usage: { ...measured.usage, latencyMs: 9000 } }],
    },
  ]);
  expect(score).toMatchObject({
    total: 2,
    turns: 3,
    passRate: 0.5,
    factualConsistency: 1,
    checkable: 1,
    verified: 1,
    fallbackRate: 1 / 3,
    under8Seconds: 2 / 3,
    p95LatencyMs: 9000,
  });
  expect(
    scoreEval([{ category: 'quiet', passed: true, turns: [qualitative] }]).factualConsistency,
  ).toBeNull();
});
