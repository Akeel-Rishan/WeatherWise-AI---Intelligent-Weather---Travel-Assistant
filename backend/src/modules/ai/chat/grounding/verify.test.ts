import { describe, expect, it } from 'vitest';
import type { ToolResult } from '../../tools/types.js';
import { extractClaims } from './extract-claims.js';
import { buildFactIndex } from './fact-index.js';
import { verifyAnswer } from './verify.js';

const cases = [
  ['24°C', [24]],
  ['24 °C', [24]],
  ['24 degrees', [24]],
  ['about 30 degrees', [30]],
  ['feels like 31°', [31]],
  ['-2.5°C', [-2.5]],
  ['24-28°C', [24, 28]],
  ['24 to 28 degrees', [24, 28]],
  ['24–28 °C', [24, 28]],
  ['20% chance', [20]],
  ['20 percent', [20]],
  ['12 km/h', [12]],
  ['12 kph', [12]],
  ['3.2 mm', [3.2]],
  ['UV index of 9', [9]],
  ['UV 9', [9]],
  ['1013 hPa', [1013]],
  ['0°F', [0]],
  ['-12–-8°F', [-12, -8]],
  ['~30 °C', [30]],
  ['temperature of 31° outside', [31]],
  ['roughly 25.1 percent', [25.1]],
  ['UV of 6.5', [6.5]],
  ['2 millimetres', [2]],
  ['3 millimeters', [3]],
  ['30 degrees Fahrenheit', [30]],
  ['12 km / h', [12]],
  ['-3 to 2°C', [-3, 2]],
  ['35%–45%', [35, 45]],
  ['UV index is 4 to 7', [4, 7]],
  ['0.8mm', [0.8]],
  ['4 PM', []],
  ['16:00', []],
  ['Sat 19 Dec', []],
  ['2026-12-19', []],
  ['3 days', []],
  ['2 hours', []],
  ['1. Pack', []],
  ['in 2026', []],
  ['top 3', []],
  ['12 mph', []],
  ['twenty degrees', []],
  ['3rd day', []],
  ['UV is high', []],
  ['30 °N', []],
] as const;
describe('numeric weather claims', () => {
  it.each(cases)('extracts %s', (text, values) =>
    expect(extractClaims(text).map((claim) => claim.value)).toEqual(values),
  );
});

const reading = (data: unknown): ToolResult => ({
  ok: true,
  data,
  meta: {
    sources: ['Open-Meteo'],
    units: {
      temperature: '°C',
      wind: 'km/h',
      precipitation: 'mm',
      pressure: 'hPa',
      visibility: 'km',
    },
  },
});
const index = buildFactIndex([
  reading({
    temperature: 29.6,
    humidity: 60,
    pressure: 1013,
    wind: { speed: 11.7, gusts: 40 },
    days: [
      { high: 28, low: -2.5, rainTotalMm: 2 },
      { high: 26, low: 22, rainTotalMm: 3 },
    ],
  }),
]);
const check = (text: string) => verifyAnswer(text, index, { unit: 'celsius' });
it('grounds classes separately, covers rounding and explicit units', () => {
  expect(check('Around 30°C, humidity 61%, wind 12 km/h, and pressure 1014 hPa.').status).toBe(
    'verified',
  );
  expect(check('31°C')).toMatchObject({ status: 'unverified', ungrounded: [{ value: 31 }] });
  expect(check('29.6%').status).toBe('unverified');
  expect(check('29.6°F').unitMismatch).toBe(true);
  expect(check('-2.5°C to 22°C').status).toBe('verified');
  expect(check('UV 9').status).toBe('unverified');
});
it('indexes differences, midpoints, totals and contextual guidelines', () => {
  expect(check('The high averages 27°C, a difference of 2°C, with 5 mm total.').status).toBe(
    'verified',
  );
  expect(check('Consider staying inside above the 70% threshold.').status).toBe('verified');
  expect(check('Rain chance 70%.').status).toBe('unverified');
  expect(verifyAnswer('Rain chance 70%.', buildFactIndex([]), { unit: 'celsius' }).status).toBe(
    'unverified',
  );
  expect(verifyAnswer('', buildFactIndex([]), { unit: 'celsius' }).status).toBe('not_applicable');
});
it('caps indexed data and keeps saved-record temperatures in their own class and unit', () => {
  const many = buildFactIndex([
    reading({ days: Array.from({ length: 800 }, (_, high) => ({ high, rainTotalMm: 1 })) }),
  ]);
  expect(many.facts.filter((fact) => !fact.derived)).toHaveLength(400);
  expect(many.facts.filter((fact) => fact.derived).length).toBeLessThanOrEqual(300);
  const saved = buildFactIndex([
    reading({
      records: [
        { unit: 'fahrenheit', stats: { temperature: { max: { value: 90, date: '2026-12-19' } } } },
      ],
    }),
  ]);
  expect(verifyAnswer('90°C', saved, { unit: 'celsius' }).status).toBe('unverified');
  expect(verifyAnswer('90°F', saved, { unit: 'fahrenheit' }).status).toBe('verified');
});
