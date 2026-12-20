import { expect, it } from 'vitest';
import { extractClaims } from './extract-claims.js';
import { buildFactIndex } from './fact-index.js';
import { verifyAnswer } from './verify.js';

it.each([
  ['88/100', 'score', 88],
  ['88 / 100', 'score', 88],
  ['0/100', 'score', 0],
  ['100/100', 'score', 100],
  ['score of 40', 'score', 40],
  ['score of 40.', 'score', 40],
  ['Scored 58', 'score', 58],
  ['scored 58%', 'score', 58],
  ['70% suitable', 'score', 70],
  ['70% suitability', 'score', 70],
  ['70 % suitability', 'score', 70],
  ['Suitability 88', 'score', 88],
  ['suitability of 90', 'score', 90],
  ['Suitability score 78', 'score', 78],
  ['suitability score of 62%', 'score', 62],
  ['It scored 77/100.', 'score', 77],
  ['-1/100', 'score', -1],
  ['A 70% chance of rain', 'percent', 70],
  ['A 70% rain chance', 'percent', 70],
  ['70%', 'percent', 70],
  ['Feels like 26°C', 'temperature', 26],
  ['Winds reach 42 km/h', 'speed', 42],
])('extracts %s without double-counting percentages', (text, kind, value) => {
  expect(extractClaims(text)).toEqual([expect.objectContaining({ class: kind, value })]);
});
it('keeps suitability claims separate from rain percentages within a tolerance of one point', () => {
  const index = buildFactIndex([
    {
      ok: true,
      data: { bestWindow: { score: 88, metrics: { rainChanceMax: 70 } } },
      meta: { sources: [] },
    },
  ]);
  expect(verifyAnswer('89/100, with 70% chance of rain.', index, { unit: 'celsius' }).status).toBe(
    'verified',
  );
  expect(verifyAnswer('70% suitable.', index, { unit: 'celsius' }).status).toBe('unverified');
  expect(verifyAnswer('90/100.', index, { unit: 'celsius' }).status).toBe('unverified');
  expect(verifyAnswer('88% rain chance.', index, { unit: 'celsius' }).status).toBe('unverified');
});
