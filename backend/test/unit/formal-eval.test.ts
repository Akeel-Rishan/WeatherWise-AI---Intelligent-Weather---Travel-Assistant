import { readFile, readdir } from 'node:fs/promises';
import { expect, it } from 'vitest';
import { evalCase, readDataset } from '../../evals/schema.js';
import { matchClaims, numericClaims } from '../../evals/scoring/claims.js';
import { evaluateCase, evaluateTurn } from '../../evals/scoring/check.js';
import { gates, summarize, wilson } from '../../evals/scoring/metrics.js';
import { extractClaims } from '../../src/modules/ai/chat/grounding/extract-claims.js';
import { sampleReview, scoreReview } from '../../scripts/eval/review-sample.js';

const measurements = [
  ['°C', 'temperature'],
  ['°F', 'temperature'],
  [' degrees', 'temperature'],
  ['%', 'percent'],
  [' percent', 'percent'],
  [' km/h', 'speed'],
  [' kph', 'speed'],
  [' mm', 'precipitation'],
  [' hPa', 'pressure'],
  ['/100', 'score'],
] as const;
const values = [0, 1, 7, 19, 35, 89];
it.each(
  measurements.flatMap(([unit, kind]) =>
    values.map((value) => [value + unit, kind, value] as const),
  ),
)('reads %s as a %s claim', (text, kind, value) => {
  expect(numericClaims(text)).toEqual([expect.objectContaining({ kind, value })]);
});

it('agrees with the production numeric extractor on an independent 300-sentence corpus', () => {
  const disagreements = [];
  for (const [unit] of measurements) {
    for (let value = 1; value <= 30; value++) {
      const text = 'The latest reading is ' + value + unit + '.';
      const independent = numericClaims(text).map((claim) => [claim.kind, claim.value]);
      const production = extractClaims(text).map((claim) => [claim.class, claim.value]);
      if (JSON.stringify(independent) !== JSON.stringify(production)) disagreements.push(text);
    }
  }
  expect(disagreements.length / 300, disagreements.join(', ')).toBeLessThanOrEqual(0.05);
  expect(numericClaims('On 2026-12-19 arrive around 8:30 AM.')).toEqual([
    expect.objectContaining({ kind: 'time', value: 510 }),
  ]);
});

it('checks numeric tolerances and computes a Wilson interval without application grounding', () => {
  const claims = numericClaims('24.6°C, 24.7°C and 7% rain.');
  expect(
    matchClaims(claims, [
      { kind: 'temperature', value: 24, unit: '°C' },
      { kind: 'percent', value: 8 },
    ]).map(({ grounded }) => grounded),
  ).toEqual([true, false, true]);
  expect(wilson(95, 100)?.[0]).toBeCloseTo(0.888, 2);
  expect(wilson(0, 0)).toBeNull();
});

it('fails the gate for a false verifier accept, invented fallback value, wrong unit or private fixture marker', () => {
  const item = evalCase.parse({
    id: 'negative',
    category: 'fallback',
    mode: 'ai_down',
    turns: [{ user: 'Weather' }],
    expect: {},
    notes: 'Check rejection.',
  });
  const input = {
    text: 'It is 99°F. EVAL_PRIVATE_NOTE_TEST.',
    mode: 'fallback',
    degradedReason: 'ai_unavailable',
    tools: ['unsupportedFixtureTool'],
    cards: [],
    clarification: false,
    productionGrounding: 'verified',
    latencyMs: 10,
    unit: 'celsius' as const,
    facts: [{ kind: 'temperature' as const, value: 24, unit: '°C' as const }],
    referenceIssues: [],
  };
  const turn = evaluateTurn(input, item, new Set(['getCurrentWeather']));
  expect(turn.hardFailures).toHaveLength(4);
  expect(gates(summarize([evaluateCase(item, [turn])]), 'mock').some((gate) => !gate.passed)).toBe(
    true,
  );
});

it('validates the complete dataset and protects source-independent truth modules', async () => {
  const cases = await readDataset();
  expect(cases).toHaveLength(120);
  expect(cases.filter(({ tags }) => tags.includes('ui'))).toHaveLength(6);
  const categories: Record<string, number> = {};
  for (const { category } of cases) categories[category] = (categories[category] ?? 0) + 1;
  expect(categories).toEqual({
    clarification: 6,
    clothing: 6,
    comparison: 8,
    daily: 9,
    fallback: 12,
    'follow-up': 8,
    historical: 6,
    limits: 6,
    'non-english': 4,
    'off-topic': 5,
    packing: 10,
    safety: 6,
    'saved-records': 4,
    scheduling: 6,
    sports: 12,
    travel: 8,
    units: 4,
  });
  expect(cases.flatMap(({ turns }) => turns.map(({ user }) => user))).toEqual(
    expect.arrayContaining([
      'Will it rain today?',
      'Plan a three-day weather-friendly trip to Ella.',
    ]),
  );
  const path = new URL('../../evals/truth/', import.meta.url);
  for (const name of await readdir(path)) {
    expect(await readFile(new URL(name, path), 'utf8')).not.toMatch(/from\s*['"][^'"]*\/src\//u);
  }
});

it('samples review answers deterministically and reads completed rubric rows', () => {
  const results = Array.from({ length: 8 }, (_, i) => {
    const item = evalCase.parse({
      id: 'answer-' + i,
      category: i % 2 ? 'daily' : 'safety',
      turns: [{ user: 'Weather' }],
      expect: {},
      notes: 'Fixture.',
    });
    const turn = evaluateTurn(
      {
        text: 'Cloudy',
        mode: 'ai',
        degradedReason: null,
        tools: [],
        cards: [],
        clarification: false,
        productionGrounding: 'none',
        latencyMs: 10,
        unit: 'celsius',
        facts: [],
        referenceIssues: [],
      },
      item,
      new Set(),
    );
    return evaluateCase(item, [turn]);
  });
  expect(sampleReview(results, 4, 12)).toEqual(sampleReview(results, 4, 12));
  expect(new Set(sampleReview(results, 4, 12).map(({ category }) => category)).size).toBe(2);
  expect(
    scoreReview('id,Clarity,Issues\r\na,5,"Good, concise"\r\nb,1,"Missed a point"\r\n', [
      'Clarity',
    ]),
  ).toEqual([{ dimension: 'Clarity', count: 2, mean: 3, lowest: 'b' }]);
});
