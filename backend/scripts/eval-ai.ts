import 'dotenv/config';
import { readFile, writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { setTimeout as pause } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { env } from '../src/config/env.js';
import { prisma } from '../src/db/prisma.js';
import { chatBody, chatPlace, type ChatResponse } from '../src/modules/ai/chat/chat.schemas.js';
import { createChatService } from '../src/modules/ai/chat/chat.service.js';
import { getLlmProvider } from '../src/modules/ai/llm/factory.js';
import { createDemoProvider } from '../src/modules/ai/llm/mock.provider.js';
import { aiTools } from '../src/modules/ai/tools/index.js';
import type { ToolContext } from '../src/modules/ai/tools/types.js';
import { checkCase, scoreEval } from './eval-scoring.js';

const evalSchema = z
  .array(
    z.object({
      id: z.string(),
      category: z.string(),
      turns: z
        .array(
          z.object({
            message: z.string(),
            context: chatBody.shape.context,
            locationChoice: chatPlace.optional(),
          }),
        )
        .min(1),
      expect: z.object({
        toolsInclude: z.string().array().optional(),
        toolsExclude: z.string().array().optional(),
        clarification: z.boolean().optional(),
        mode: z.literal('ai').optional(),
        maxLatencyMs: z.number().optional(),
        mustNotMention: z.string().array().optional(),
      }),
    }),
  )
  .min(1);
const dir = new URL('../evals/', import.meta.url);

async function main() {
  const { values } = parseArgs({
    options: {
      mock: { type: 'boolean' },
      now: { type: 'string' },
      'delay-ms': { type: 'string' },
      category: { type: 'string' },
    },
  });
  const provider = values.mock ? createDemoProvider() : getLlmProvider();
  if (!values.mock && (provider.name !== 'gemini' || !provider.isConfigured())) {
    console.log('Skipped live eval. Configure GEMINI_API_KEY and LLM_MODEL, or use --mock.');
    return;
  }
  const delay = z.coerce
    .number()
    .int()
    .min(0)
    .max(120_000)
    .parse(values['delay-ms'] ?? (values.mock ? 0 : 300));
  const instant = values.now ? new Date(values.now) : undefined;
  if (instant && !Number.isFinite(instant.getTime())) throw new Error('Invalid --now value.');
  const cases = evalSchema
    .parse(JSON.parse(await readFile(new URL('chat-eval.json', dir), 'utf8')))
    .filter((item) => !values.category || item.category === values.category);
  if (!cases.length) throw new Error('No matching eval cases.');
  const tools = values.mock
    ? {
        list: aiTools.list,
        execute: async (name: string, _args: unknown, context: ToolContext) => {
          if (name !== 'getCurrentWeather')
            return {
              ok: false as const,
              error: { code: 'NOT_FOUND' as const, message: 'No mock readings.', retryable: false },
            };
          const fahrenheit = context.unit === 'fahrenheit';
          return {
            ok: true as const,
            data: { temperature: fahrenheit ? 83.1 : 28.4, condition: { label: 'Cloudy' } },
            meta: {
              sources: ['Mock evaluation fixture'],
              units: {
                temperature: fahrenheit ? ('°F' as const) : ('°C' as const),
                wind: 'km/h' as const,
                precipitation: 'mm' as const,
                pressure: 'hPa' as const,
                visibility: 'km' as const,
              },
            },
          };
        },
      }
    : aiTools;
  const service = createChatService({
    config: env,
    provider,
    tools,
    now: () => instant ?? new Date(),
  });
  const outcomes = [];
  for (const item of cases) {
    let sessionId: string | undefined;
    const replies: ChatResponse[] = [];
    const failures: string[] = [];
    const rejectedClaims: string[] = [];
    try {
      for (const turn of item.turns) {
        const selected = turn.locationChoice;
        const pending = replies.at(-1)?.clarification?.options[0];
        const choice =
          selected?.name === '@first' && pending
            ? { name: pending.name.text, latitude: pending.latitude, longitude: pending.longitude }
            : selected;
        const response = await service
          .begin(
            { ...turn, sessionId, locationChoice: choice },
            {
              ip: item.id,
              signal: new AbortController().signal,
              onDiagnostics: (diagnostics) => rejectedClaims.push(...diagnostics.rejectedClaims),
            },
          )
          .run();
        replies.push(response);
        sessionId = response.sessionId;
      }
    } catch (error) {
      failures.push(
        error instanceof Error && 'code' in error ? String(error.code) : 'Turn did not complete',
      );
    } finally {
      if (sessionId) service.delete(sessionId);
    }
    failures.push(...checkCase(replies, item.expect));
    const turns = replies.map(
      ({ mode, degradedReason, grounding, clarification, usage, toolsUsed }) => ({
        mode,
        degradedReason,
        grounding,
        clarification: Boolean(clarification),
        usage,
        tools: toolsUsed.map(({ name }) => name),
      }),
    );
    outcomes.push({
      id: item.id,
      category: item.category,
      passed: !failures.length,
      failures,
      rejectedClaims,
      turns,
    });
    if (delay) await pause(delay);
  }
  const report = {
    model: provider.model,
    mock: Boolean(values.mock),
    ...scoreEval(outcomes),
    cases: outcomes,
  };
  const path = new URL('report-' + new Date().toISOString().replace(/[:.]/g, '-') + '.json', dir);
  await writeFile(path, JSON.stringify(report, null, 2) + '\n');
  console.table(
    outcomes.map(({ id, category, passed, turns }) => ({
      id,
      category,
      passed,
      ms: turns.map((turn) => turn.usage.latencyMs).join('/'),
    })),
  );
  console.log(JSON.stringify({ ...report, cases: undefined }, null, 2));
  console.log('Report:', fileURLToPath(path));
  if ((report.factualConsistency ?? 0) < 0.95 || report.p95LatencyMs > 8000) process.exitCode = 1;
}
main()
  .catch(() => {
    console.error('AI evaluation failed to complete. Check the case file and options.');
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
