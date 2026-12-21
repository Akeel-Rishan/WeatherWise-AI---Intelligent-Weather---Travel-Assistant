import 'dotenv/config';
import { parseArgs } from 'node:util';
import { createMockProvider } from '../src/modules/ai/llm/mock.provider.js';
import { createTripService, getTripPlan } from '../src/modules/travel/plan.service.js';
import { createTripOverviewService } from '../src/modules/travel/overview/service.js';
import { verifyTripOverview } from '../src/modules/travel/overview/verify.js';
import { tripBody } from '../src/modules/travel/trip.schemas.js';
import { syntheticForecast, tripInstant } from './trip-fixtures.js';

const { values } = parseArgs({ options: { mock: { type: 'boolean' }, live: { type: 'boolean' } } });
if (!values.mock && !values.live) throw new Error('Choose --mock or --live.');
const places = [
  ['Ella', 6.87, 81.05, 'hiking_trip'],
  ['Nuwara Eliya', 6.95, 80.79, 'hiking_trip'],
  ['Colombo', 6.93, 79.86, 'business_travel'],
  ['Galle', 6.05, 80.22, 'beach_holiday'],
  ['Kandy', 7.29, 80.63, 'family_vacation'],
  ['Jaffna', 9.66, 80.02, 'road_trip'],
  ['Matara', 5.95, 80.54, 'beach_holiday'],
  ['Anuradhapura', 8.31, 80.4, 'sightseeing'],
  ['Negombo', 7.21, 79.84, 'solo_travelling'],
  ['Badulla', 6.98, 81.06, 'adventure_travel'],
] as const;
const mockText =
  'Keep your outdoor schedule flexible and give the earlier hours priority when they are more comfortable. Check the rain forecast as your plans develop, and keep an indoor option ready for changes in the weather. Review the packing checklist before setting out.';
const mock = createMockProvider(
  () => ({ text: mockText, toolCalls: [], finishReason: 'stop' }),
  false,
);
const nominal = createTripService({
  weather: async () => syntheticForecast('perfect_mild'),
  clock: () => tripInstant,
});
const plan = values.mock ? nominal.getTripPlan : getTripPlan;
const service = createTripOverviewService({
  plan,
  ...(values.mock ? { provider: () => mock } : {}),
});
const results: {
  mode: string;
  reason: string | null;
  verified: boolean;
  latency: number;
  leak: boolean;
  unitMismatch: boolean;
  unlisted: number;
  weekday: number;
  words: number;
}[] = [];
for (const [name, latitude, longitude, tripType] of places)
  for (const unit of ['celsius', 'fahrenheit']) {
    const input = tripBody.parse({
      destination: { name, latitude, longitude },
      tripType,
      unit,
      when: 'next_3_days',
    });
    const start = performance.now();
    const result = await service.inspect(input);
    const latency = Math.round(performance.now() - start);
    const verification = verifyTripOverview(
      result.response.overview.text,
      result.facts,
      await plan(input),
    );
    results.push({
      mode: result.response.mode,
      reason: result.response.degradedReason,
      verified: result.response.grounding.status === 'verified',
      latency,
      leak: verification.leaked,
      unitMismatch: verification.unitMismatch,
      unlisted: verification.invalidPack.length,
      weekday: verification.invalidDays.length,
      words: result.response.overview.text.trim().split(/\s+/).length,
    });
  }
const percentile = (list: number[], fraction: number) =>
  [...list].sort((a, b) => a - b)[Math.max(0, Math.ceil(list.length * fraction) - 1)];
const count = (property: 'leak' | 'unitMismatch' | 'verified') =>
  results.filter((row) => row[property]).length;
const ai = results.filter((row) => row.mode === 'ai').length;
const report = {
  attempts: results.length,
  ai,
  verified: count('verified'),
  templates: results.reduce<Record<string, number>>((map, row) => {
    if (row.reason) map[row.reason] = (map[row.reason] ?? 0) + 1;
    return map;
  }, {}),
  p50Ms: percentile(
    results.map((row) => row.latency),
    0.5,
  ),
  p95Ms: percentile(
    results.map((row) => row.latency),
    0.95,
  ),
  leaks: count('leak'),
  unitMismatches: count('unitMismatch'),
  weekdays: results.reduce((sum, row) => sum + row.weekday, 0),
  packing: results.reduce((sum, row) => sum + row.unlisted, 0),
  words: [
    Math.min(...results.map((row) => row.words)),
    Math.max(...results.map((row) => row.words)),
  ],
};
console.log(JSON.stringify(report, null, 2));
if (ai / results.length < 0.9 || report.leaks || report.unitMismatches) process.exitCode = 1;
