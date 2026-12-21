// Step 25 sections 5.4, 8 and 10. Exact deterministic outputs and prompt versioning.
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { expect, it } from 'vitest';
import { createTripService } from '../../src/modules/travel/plan.service.js';
import { buildTripFacts } from '../../src/modules/travel/engine/trip-facts.js';
import { tripBody } from '../../src/modules/travel/trip.schemas.js';
import { evaluatePacking } from '../../src/modules/travel/packing/evaluate.js';
import {
  buildSummaryPrompt,
  SUMMARY_PROMPT_VERSION,
} from '../../src/modules/ai/summary/summary-prompt.js';
import { buildSummaryFacts } from '../../src/modules/ai/summary/facts.js';
import { buildSystemPrompt, PROMPT_VERSION } from '../../src/modules/ai/chat/system-prompt.js';
import { overviewFacts } from '../../src/modules/travel/overview/facts.js';
import {
  overviewMessages,
  TRIP_OVERVIEW_PROMPT_VERSION,
} from '../../src/modules/travel/overview/prompt.js';
import { verifyAnswer } from '../../src/modules/ai/chat/grounding/verify.js';
import { colomboExample } from '../../src/modules/weather/weather.examples.js';
import { overviewData } from '../../src/modules/weather/weather.schemas.js';
import { syntheticForecast, tripScenarios } from '../../scripts/trip-fixtures.js';
import { expectGolden } from '../helpers/golden.js';
import { pinnedClock, TEST_NOW } from '../helpers/clock.js';

const input = tripBody.parse({
  destination: { name: 'Ella', latitude: 6.87, longitude: 81.05 },
  tripType: 'hiking_trip',
  activities: ['hiking'],
  when: 'next_3_days',
});

it('includes the warm jacket at 14°C but excludes it at 14.1°C', () => {
  const base = buildTripFacts([], input, null);
  const jacket = (feelsLikeMin: number) =>
    evaluatePacking({ ...base, feelsLikeMin }, 'celsius').items.some(
      (item) => item.id === 'warm_jacket',
    );
  expect(jacket(14)).toBe(true);
  expect(jacket(14.1)).toBe(false);
});

it('accepts the temperature tolerance boundary and rejects temperatures beyond it', () => {
  const index = {
    facts: [{ class: 'temperature', value: 24, unit: 'celsius' }] as const,
    weatherToolsUsed: true,
  };
  const verify = (text: string) =>
    verifyAnswer(text, { ...index, facts: [...index.facts] }, { unit: 'celsius' }).status;
  expect(verify('The temperature is 24.6°C.')).toBe('verified');
  expect(verify('The temperature is 24.7°C.')).toBe('unverified');
});

it('keeps the trip matrix slot decisions and packing quantities stable', async () => {
  const outputs = await Promise.all(
    tripScenarios.map(async (scenario) => {
      const service = createTripService({
        weather: async () => syntheticForecast(scenario),
        clock: pinnedClock,
      });
      const plan = await service.getTripPlan(input);
      return { scenario, plan };
    }),
  );
  await expectGolden('trip-matrix', outputs);
});

it('requires a prompt version bump when deterministic rendered prompts change', async () => {
  const service = createTripService({
    weather: async () => syntheticForecast('perfect_mild'),
    clock: pinnedClock,
  });
  const plan = await service.getTripPlan(input);
  const digest = (value: unknown) =>
    createHash('sha256').update(JSON.stringify(value)).digest('hex');
  const record = {
    chat: {
      version: PROMPT_VERSION,
      sha256: digest(
        buildSystemPrompt({
          unit: 'celsius',
          nowUtc: TEST_NOW,
          focus: { location: null, when: null, activity: null },
        }),
      ),
    },
    summary: {
      version: SUMMARY_PROMPT_VERSION,
      sha256: digest(
        buildSummaryPrompt(
          buildSummaryFacts({
            overview: overviewData.parse(colomboExample),
            unit: 'celsius',
            nowUtc: pinnedClock(),
          }),
        ),
      ),
    },
    tripOverview: {
      version: TRIP_OVERVIEW_PROMPT_VERSION,
      sha256: digest(overviewMessages(overviewFacts(plan))),
    },
  };
  const file = new URL('../golden/prompts.json', import.meta.url);
  const previous = await readFile(file, 'utf8')
    .then((text) => JSON.parse(text) as typeof record)
    .catch((error: NodeJS.ErrnoException) => {
      if (error.code === 'ENOENT' && process.env.UPDATE_GOLDEN === '1') return undefined;
      throw error;
    });
  if (previous)
    for (const key of ['chat', 'summary', 'tripOverview'] as const) {
      if (previous[key].sha256 !== record[key].sha256)
        expect(record[key].version, key + ' prompt text changed without a version bump').not.toBe(
          previous[key].version,
        );
    }
  if (process.env.UPDATE_GOLDEN === '1')
    await writeFile(file, JSON.stringify(record, null, 2) + '\n');
  else expect(record).toEqual(previous);
});
