import 'dotenv/config';
import { env } from '../src/config/env.js';
import { getLlmProvider } from '../src/modules/ai/llm/factory.js';
import type { LlmMessage, LlmRequest } from '../src/modules/ai/llm/types.js';
import { aiTools } from '../src/modules/ai/tools/index.js';
import { resultBytes } from '../src/modules/ai/tools/registry.js';
import { prisma } from '../src/db/prisma.js';
import { AppError } from '../src/utils/AppError.js';

async function main() {
  const provider = getLlmProvider();
  if (provider.name !== 'gemini' || !provider.isConfigured()) {
    console.log(
      'Skipped Gemini smoke test. Set LLM_PROVIDER=gemini, GEMINI_API_KEY and LLM_MODEL in backend/.env.',
    );
    return;
  }
  console.log('Gemini model:', provider.model);
  async function generate(request: LlmRequest) {
    const started = performance.now();
    const response = await provider.generate(request);
    console.log('Generate:', {
      elapsedMs: Math.round(performance.now() - started),
      usage: response.usage,
      finish: response.finishReason,
    });
    return response;
  }
  const plain = await generate({
    messages: [{ role: 'user', text: 'Reply with the word ready.' }],
  });
  console.log('Plain response:', plain.text);
  const scenarios = [
    "What's the weather like in Colombo right now? One sentence.",
    "What's the weather in Springfield? Use resolveLocation to check which city before answering.",
    'What will the weather be 20 days from now in Kandy? Use getWeatherForecast with that explicit local date.',
  ];
  for (const prompt of scenarios) {
    console.log('Scenario:', prompt);
    const now = new Date();
    const messages: LlmMessage[] = [{ role: 'user', text: prompt }];
    const context = {
      unit: 'celsius' as const,
      locale: 'en' as const,
      now: () => now,
      budget: { remaining: env.AI_MAX_TOOL_CALLS_PER_REQUEST },
    };
    for (let step = 0; step <= env.AI_MAX_TOOL_CALLS_PER_REQUEST; step++) {
      const answer = await generate({ messages, tools: aiTools.list() });
      if (!answer.toolCalls.length) {
        console.log('Answer:', answer.text);
        break;
      }
      messages.push({
        role: 'assistant',
        text: answer.text ?? undefined,
        toolCalls: answer.toolCalls,
      });
      for (const call of answer.toolCalls) {
        const started = performance.now();
        const result = await aiTools.execute(call.name, call.args, context);
        console.log('Tool:', call.name, {
          bytes: resultBytes(result),
          elapsedMs: Math.round(performance.now() - started),
          result,
        });
        messages.push({ role: 'tool', toolCallId: call.id, name: call.name, result });
      }
      if (context.budget.remaining === 0) {
        const final = await generate({ messages, tools: aiTools.list(), toolMode: 'none' });
        console.log('Answer:', final.text);
        break;
      }
    }
  }
}
main()
  .catch((error: unknown) => {
    console.error(
      error instanceof AppError
        ? error.code + ': ' + error.message
        : 'The Gemini smoke test failed.',
    );
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
