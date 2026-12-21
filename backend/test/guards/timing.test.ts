// Step 25 sections 2 and 4. Bound wall-clock use and protect coverage scope.
import { expect, it } from 'vitest';
import { scanTiming } from './time-random.js';
import allowances from './time-random-allowlist.json' with { type: 'json' };
import exclusions from '../coverage-exclusions.json' with { type: 'json' };

it('requires a justified entry for each existing source of real time or randomness', async () => {
  const expected = Object.fromEntries(
    Object.entries(allowances).map(([file, entry]) => {
      expect(entry.reason.trim().length, file).toBeGreaterThan(15);
      return [file, entry.count];
    }),
  );
  expect(await scanTiming()).toEqual(expected);
});

it('keeps coverage exclusions limited to declarations, generated code and documented bootstrap', () => {
  expect(Object.keys(exclusions)).toEqual([
    'src/**/*.d.ts',
    'src/generated/**',
    'src/index.ts',
    'src/docs/openapi.ts',
  ]);
  for (const reason of Object.values(exclusions)) expect(reason.length).toBeGreaterThan(15);
});
