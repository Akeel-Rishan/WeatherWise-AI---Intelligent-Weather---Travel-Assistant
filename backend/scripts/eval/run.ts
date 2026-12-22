import { execFileSync, spawnSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { getGlobalDispatcher, MockAgent, setGlobalDispatcher } from 'undici';
import { z } from 'zod';
import { DATASET_VERSION, readDataset, type EvalCase } from '../../evals/schema.js';
import { evaluateCase, evaluateTurn, type EvaluatedTurn } from '../../evals/scoring/check.js';
import { buildTestApp } from '../../test/helpers/app.js';
import { testDatabaseUrl } from '../../test/helpers/db.js';
import { places, WORLD_NOW, WORLD_VERSION, type PlaceKey } from '../../test/fakes/world/places.js';
import { referenceFor } from './reference.js';
import { writeReports } from './report.js';

const { values } = parseArgs({
  options: {
    provider: { type: 'string', default: 'mock' },
    cases: { type: 'string' },
    category: { type: 'string' },
    repeats: { type: 'string', default: '1' },
    concurrency: { type: 'string' },
    'delay-ms': { type: 'string' },
    seed: { type: 'string', default: '1' },
    'report-dir': { type: 'string' },
    'write-summary': { type: 'boolean' },
    'allow-skip': { type: 'boolean' },
    'fail-fast': { type: 'boolean' },
    verbose: { type: 'boolean' },
    'max-runtime-ms': { type: 'string' },
  },
});
const integer = (value: string, lo: number, hi: number) =>
  z.coerce.number().int().min(lo).max(hi).parse(value);
const profile = z.enum(['mock', 'live']).parse(values.provider);
const repeats = integer(values.repeats, 1, 10);
const concurrency = profile === 'live' ? 1 : integer(values.concurrency ?? '4', 1, 8);
const pace = integer(values['delay-ms'] ?? (profile === 'live' ? '300' : '0'), 0, 60_000);
const seed = integer(values.seed, 0, 2_147_483_647);
const runtimeLimit = values['max-runtime-ms']
  ? integer(values['max-runtime-ms'], 1000, 7_200_000)
  : Infinity;
const backend = fileURLToPath(new URL('../../', import.meta.url));
const fixtureUrl =
  'postgresql://weatherwise_test:weatherwise_test_local@127.0.0.1:5433/weatherwise_test';
const localPath = (name: string) => fileURLToPath(new URL(name, import.meta.url));

function selected(id: string) {
  return (
    !values.cases ||
    values.cases
      .split(',')
      .some((pattern) =>
        new RegExp(
          '^' + pattern.replace(/[.+?^$${}()|[\]\\]/gu, '\\$&').replaceAll('*', '.*') + '$',
          'u',
        ).test(id),
      )
  );
}
function site(key: PlaceKey) {
  const p = places[key];
  return {
    name: p.name,
    admin1: p.region,
    country: p.country,
    countryCode: p.code,
    latitude: p.lat,
    longitude: p.lon,
    timezone: p.zone,
  };
}

async function main() {
  if (profile === 'live') {
    try {
      process.loadEnvFile(localPath('../../.env'));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
    if (!process.env.GEMINI_API_KEY?.trim() || !process.env.LLM_MODEL?.trim()) {
      console.log('Set GEMINI_API_KEY and LLM_MODEL to run the live evaluation.');
      if (!values['allow-skip']) process.exitCode = 1;
      return;
    }
  }
  const dataset = (await readDataset()).filter(
    (item) => selected(item.id) && (!values.category || item.category === values.category),
  );
  if (!dataset.length) throw new Error('No evaluation cases matched.');
  const usesDatabase = dataset.some((item) => item.category === 'saved-records');
  const db = usesDatabase
    ? testDatabaseUrl({
        ...process.env,
        DATABASE_URL_TEST: process.env.DATABASE_URL_TEST ?? fixtureUrl,
      })
    : fixtureUrl;
  if (!['127.0.0.1', 'localhost'].includes(new URL(db).hostname))
    throw new Error('Evaluation data requires a local disposable test database.');
  Object.assign(process.env, {
    NODE_ENV: 'test',
    DATABASE_URL: db,
    DIRECT_URL: db,
    CLOCK_FIXED_ISO: WORLD_NOW,
    NOMINATIM_USER_AGENT: 'WeatherWiseAI/1.0 (contact: test@example.invalid)',
    AI_DAILY_MESSAGE_CAP: '0',
    RATE_LIMIT_MAX: '10000',
    WEATHER_RATE_LIMIT_MAX: '10000',
    LOCATION_RATE_LIMIT_MAX: '10000',
    HISTORICAL_RATE_LIMIT_MAX: '10000',
    ACTIVITY_RATE_LIMIT_MAX: '10000',
    COMPARE_RATE_LIMIT_MAX: '10000',
    TRIP_RATE_LIMIT_MAX: '10000',
    HISTORY_WRITE_RATE_LIMIT_MAX: '10000',
    LLM_PROVIDER: profile === 'live' ? 'gemini' : 'mock',
    ENABLE_AI_DEV_ROUTES: 'false',
  });
  if (profile === 'mock') delete process.env.GEMINI_API_KEY;
  if (usesDatabase) {
    for (const args of [['migrate', 'deploy'], ['generate']]) {
      const result = spawnSync(process.execPath, ['node_modules/prisma/build/index.js', ...args], {
        cwd: backend,
        env: process.env,
        stdio: 'inherit',
      });
      if (result.status !== 0) throw new Error('Could not prepare the evaluation database.');
    }
  }

  const previous = getGlobalDispatcher();
  const agent = new MockAgent();
  agent.disableNetConnect();
  agent.enableNetConnect(/^(?:127\.0\.0\.1|localhost)(?::\d+)?$/u);
  if (profile === 'live') agent.enableNetConnect(/^generativelanguage\.googleapis\.com(?::443)?$/u);
  setGlobalDispatcher(agent);
  try {
    await evaluate(dataset, usesDatabase);
  } finally {
    await agent.close();
    setGlobalDispatcher(previous);
  }
}

async function evaluate(dataset: EvalCase[], usesDatabase: boolean) {
  const { env } = await import('../../src/config/env.js');
  const { createChatService } = await import('../../src/modules/ai/chat/chat.service.js');
  const { createSessionStore } = await import('../../src/modules/ai/chat/session-store.js');
  const { createScriptedMock, loadMockRules } =
    await import('../../src/modules/ai/llm/scripted-mock.js');
  const { makeLlmProvider } = await import('../../src/modules/ai/llm/factory.js');
  const { aiTools } = await import('../../src/modules/ai/tools/index.js');
  const { PROMPT_VERSION } = await import('../../src/modules/ai/chat/system-prompt.js');
  const { SUMMARY_PROMPT_VERSION } = await import('../../src/modules/ai/summary/summary-prompt.js');
  const { TRIP_OVERVIEW_PROMPT_VERSION } =
    await import('../../src/modules/travel/overview/prompt.js');
  const { prisma } = await import('../../src/db/prisma.js');
  const system = await buildTestApp({}, { world: true });
  const savedIds: string[] = [];
  try {
    if (usesDatabase) {
      for (const key of ['colombo', 'kandy', 'ella', 'nuwara'] as const) {
        const { name, admin1, country, latitude, longitude } = site(key);
        const response = await system.request
          .post('/api/history')
          .send({
            location: { name, admin1, country, latitude: latitude + 0.0012, longitude },
            startDate: '2026-12-03',
            endDate: '2026-12-09',
            unit: 'celsius',
            notes: 'Forecast evaluation fixture',
          })
          .expect(201);
        savedIds.push(z.object({ data: z.object({ id: z.uuid() }) }).parse(response.body).data.id);
      }
    }
    const rules = loadMockRules(
      JSON.parse(
        await readFile(new URL('../../test/fakes/world/llm-rules.json', import.meta.url), 'utf8'),
      ),
    );
    const live =
      profile === 'live' ? makeLlmProvider({ ...env, LLM_PROVIDER: 'gemini' }) : undefined;
    const declarations = aiTools.list();
    const allowList = new Set(declarations.map(({ name }) => name));
    const all = Array.from({ length: repeats }, () => dataset).flat();
    const offset = seed % all.length;
    const queue = [...all.slice(offset), ...all.slice(0, offset)];
    const outcomes: ReturnType<typeof evaluateCase>[] = [];
    const started = performance.now();
    await Promise.all(
      Array.from({ length: concurrency }, async () => {
        while (queue.length && performance.now() - started < runtimeLimit) {
          const item = queue.shift();
          if (!item) return;
          const provider =
            item.mode === 'normal'
              ? (live ?? createScriptedMock(rules))
              : createScriptedMock(rules, async () => ({
                  mode: item.mode === 'ai_down' ? 'unavailable' : 'timeout',
                }));
          const store = createSessionStore({
            ttlMs: 60_000,
            maxSessions: 2,
            now: () => Date.parse(WORLD_NOW),
          });
          const service = createChatService({
            config: env,
            provider,
            tools: aiTools,
            now: () => new Date(WORLD_NOW),
            store,
          });
          const turns: EvaluatedTurn[] = [];
          let sessionId: string | undefined;
          let failure: string | undefined;
          try {
            for (const turn of item.turns) {
              const unit = turn.context?.unit ?? 'celsius';
              const references = await Promise.all(
                item.references.map((reference) => referenceFor(system.request, reference, unit)),
              );
              const reply = await service
                .begin(
                  {
                    message: turn.user,
                    sessionId,
                    context: {
                      unit,
                      selectedLocation: turn.context?.selectedPlace
                        ? site(turn.context.selectedPlace)
                        : undefined,
                    },
                    locationChoice: turn.locationChoice ? site(turn.locationChoice) : undefined,
                  },
                  { ip: item.id, signal: new AbortController().signal },
                )
                .run();
              sessionId = reply.sessionId;
              const text = reply.reply.text;
              const referenceIssues = references.flatMap(({ names }) =>
                names
                  .filter((name) => !text.includes(name))
                  .map((name) => 'Comparison winner ' + name + ' missing'),
              );
              turns.push(
                evaluateTurn(
                  {
                    text,
                    mode: reply.mode,
                    degradedReason: reply.degradedReason,
                    tools: reply.toolsUsed.map(({ name }) => name),
                    cards: reply.cards.map(({ type }) => type),
                    clarification: Boolean(reply.clarification),
                    productionGrounding: reply.grounding.status,
                    latencyMs: reply.usage.latencyMs,
                    unit,
                    facts: references.flatMap(({ facts }) => facts),
                    referenceIssues,
                  },
                  item,
                  allowList,
                ),
              );
            }
          } catch (error) {
            failure =
              error instanceof Error
                ? error.message.slice(0, 200)
                : 'Unrecognized evaluation error';
          } finally {
            if (sessionId) service.delete(sessionId);
            store.dispose();
          }
          const result = evaluateCase(item, turns, failure);
          outcomes.push(result);
          if (values.verbose) console.log(item.id, result.passed ? 'pass' : result.failures);
          if (values['fail-fast'] && !result.passed) queue.length = 0;
          if (pace) await delay(pace);
        }
      }),
    );
    const now = new Date().toISOString();
    const git = execFileSync('git', ['rev-parse', '--short', 'HEAD'], {
      cwd: backend,
      encoding: 'utf8',
    }).trim();
    const passed = await writeReports({
      outcomes: outcomes.sort((a, b) => a.id.localeCompare(b.id)),
      profile,
      directory:
        values['report-dir'] ?? localPath('../../evals/reports/' + now.replace(/[:.]/gu, '-')),
      writeSummary: Boolean(values['write-summary']),
      filtered: Boolean(values.category || values.cases),
      planned: all.length,
      meta: {
        date: now,
        dataset: DATASET_VERSION,
        world: WORLD_VERSION,
        model: live?.model ?? 'scripted mock',
        repeats,
        seed,
        commit: git,
        chatPrompt: PROMPT_VERSION,
        summaryPrompt: SUMMARY_PROMPT_VERSION,
        tripPrompt: TRIP_OVERVIEW_PROMPT_VERSION,
        runtimeMs: Math.round(performance.now() - started),
      },
    });
    if (!passed) process.exitCode = 1;
  } finally {
    for (const id of savedIds) await system.request.delete('/api/history/' + id);
    await system.close();
    await prisma.$disconnect();
  }
}

await main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'Evaluation failed.');
  process.exitCode = 1;
});
