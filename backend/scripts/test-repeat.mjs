import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';

const [mode] = process.argv.slice(2);
const zones = ['UTC', 'Asia/Colombo', 'America/Los_Angeles', 'Pacific/Auckland'];
const cli = './node_modules/vitest/vitest.mjs';
const driver = './node_modules/tsx/dist/cli.mjs';
const observed = [];
mkdirSync('../reports/testing/shuffle', { recursive: true });
for (const tz of mode === 'tz'
  ? zones
  : Array.from({ length: mode === 'flaky' ? 5 : 1 }, () => process.env.TZ ?? 'UTC')) {
  const seed =
    mode === 'tz'
      ? undefined
      : Number(process.env.TEST_SEED ?? Math.floor(Math.random() * 2 ** 31));
  console.log('Test run', { timeZone: tz, ...(seed === undefined ? {} : { seed }) });
  const report = '../reports/testing/shuffle/seed-' + seed + '.json';
  const args =
    seed === undefined
      ? [cli, 'run', '--project', 'unit']
      : [
          driver,
          'scripts/test-integration.ts',
          'shuffle',
          '--sequence.shuffle',
          '--sequence.seed=' + seed,
          '--reporter=default',
          '--reporter=json',
          '--outputFile.json=' + report,
        ];
  const env = { ...process.env, TZ: tz, ...(seed === undefined ? {} : { FC_RUNS: '50' }) };
  delete env.GEMINI_API_KEY;
  const outcome = spawnSync(process.execPath, args, { env, stdio: 'inherit' });
  if (outcome.error) throw outcome.error;
  if (outcome.status !== 0) process.exit(outcome.status ?? 1);
  if (seed !== undefined) {
    const result = JSON.parse(readFileSync(report, 'utf8'));
    console.log({ passed: result.numPassedTests, failed: result.numFailedTests });
    observed.push(result.numPassedTests);
    if (observed[0] !== result.numPassedTests) process.exit(1);
  }
}
console.log(
  mode === 'tz' ? 'All four timezone runs passed.' : 'Passed counts: ' + observed.join(', '),
);
