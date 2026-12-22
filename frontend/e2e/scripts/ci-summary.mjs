import { readFile } from 'node:fs/promises';
import { appendFile } from 'node:fs/promises';

const raw = await readFile('reports/e2e/results.json', 'utf8').catch(() => null);
if (!raw) {
  console.log('Browser runner exited before writing its results.');
  process.exit(0);
}
const { stats, suites } = JSON.parse(raw);
const flaky = [];
function inspect(suite) {
  for (const spec of suite.specs ?? []) {
    for (const result of spec.tests ?? []) {
      if (result.status === 'flaky') flaky.push(spec.title + ' · ' + result.projectName);
    }
  }
  for (const child of suite.suites ?? []) inspect(child);
}
for (const suite of suites) inspect(suite);
const summary =
  [
    '## Browser verification',
    '',
    'Passed ' +
      stats.expected +
      ' · Failed ' +
      stats.unexpected +
      ' · Flaky ' +
      stats.flaky +
      ' · Skipped ' +
      stats.skipped,
    '',
    ...flaky.map(
      (title) => '- ' + title + ' (see the Playwright report artifact for the retry trace)',
    ),
  ].join('\n') + '\n';
console.log(summary);
if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, summary);
