import { expect, it } from 'vitest';
import { parseSpec, traceMatrix } from './trace-matrix.mjs';

it('collects real test tags and excludes expired quarantine declarations', () => {
  const cases = parseSpec(
    'checks.spec.ts',
    `
    // test('[US-04][F08] comment only', () => {});
    test('[US-01][F01] dashboard @smoke', async () => {});
    test('[US-02][F02] geolocation @quarantine', { annotation: {description:'GH-45 expires 2026-01-01'} }, async () => {});
  `,
  );
  expect(cases).toHaveLength(2);
  const result = traceMatrix(cases, '2026-12-19');
  expect(result.rows.find(({ id }) => id === 'US-01')?.entries).toHaveLength(1);
  expect(result.rows.find(({ id }) => id === 'US-02')?.entries).toHaveLength(0);
  expect(result.errors).toEqual(
    expect.arrayContaining([
      'Missing or expired quarantine at checks.spec.ts:4',
      'No active browser test for US-04',
    ]),
  );
});
