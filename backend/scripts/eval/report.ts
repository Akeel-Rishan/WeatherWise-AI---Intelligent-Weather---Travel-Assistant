import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { format } from 'prettier';
import { gates, summarize, type Evaluation } from '../../evals/scoring/metrics.js';

const xml = (value: string) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
const cell = (value: string) => value.replaceAll('|', '\\|').replaceAll('\n', ' ');
const metricValue = (value: unknown) =>
  typeof value === 'number' ? String(Number(value.toFixed(4))) : '—';

export async function writeReports(options: {
  outcomes: Evaluation[];
  profile: 'mock' | 'live';
  meta: Record<string, string | number | null>;
  directory: string;
  writeSummary: boolean;
  filtered: boolean;
  planned: number;
}) {
  const { outcomes, profile, meta, directory, writeSummary, filtered } = options;
  const metrics = summarize(outcomes);
  const thresholds = [
    ...gates(metrics, profile, filtered),
    {
      metric: 'completedCases',
      value: outcomes.length,
      operator: '≥',
      target: options.planned,
      passed: outcomes.length === options.planned,
    },
  ];
  const failed = outcomes.filter((item) => !item.passed);
  const disagreements = metrics.verifierDisagreements;
  const summary = [
    '# WeatherWise AI evaluation',
    '',
    'Mode **' + (profile === 'mock' ? 'deterministic' : 'live model on synthetic weather') + '**',
    '',
    ...Object.entries(meta).map(([key, value]) => '- ' + key + ' ' + (value ?? '—')),
    '',
    '| Metric | Measured | Threshold | Result |',
    '| --- | ---: | ---: | --- |',
    ...thresholds.map(
      (gate) =>
        '| ' +
        gate.metric +
        ' | ' +
        metricValue(gate.value) +
        ' | ' +
        gate.operator +
        ' ' +
        gate.target +
        ' | ' +
        (gate.passed ? 'Pass' : 'Fail') +
        ' |',
    ),
    '',
    '## Category results',
    '',
    '| Category | Passed | Evaluated | p95 ms |',
    '| --- | ---: | ---: | ---: |',
    ...Object.entries(metrics.categories).map(
      ([key, value]) =>
        '| ' +
        key +
        ' | ' +
        value.passed +
        ' | ' +
        value.total +
        ' | ' +
        metricValue(value.p95Ms) +
        ' |',
    ),
    '',
    '## Interpretation',
    '',
    'Card correctness ' +
      metricValue(metrics.cardCorrectness) +
      '. Exact tool-call discipline ' +
      metricValue(metrics.exactToolCallDiscipline) +
      '. Repeat agreement (mode, tools, cards and numeric claims) ' +
      metricValue(metrics.repeatAgreement) +
      '.',
    '',
    'Claim-level precision ' +
      metricValue(metrics.precision) +
      '. AI-mode factual consistency Wilson 95% interval ' +
      (metrics.factualWilson95?.map(metricValue).join(' to ') ?? 'unavailable') +
      '.',
    'Checkable answers in AI mode ' +
      metrics.answersChecked.ai +
      ' and in fallback ' +
      metrics.answersChecked.fallback +
      '.',
    'p50 ' +
      metricValue(metrics.p50Ms) +
      ' ms, p95 ' +
      metricValue(metrics.p95Ms) +
      ' ms, maximum ' +
      metricValue(metrics.maxMs) +
      ' ms. Share under 8 seconds ' +
      metricValue(metrics.underEightSeconds) +
      '.',
    'Fallback rate ' +
      metricValue(metrics.fallbackRate) +
      '. Degraded reasons ' +
      JSON.stringify(metrics.degradedReasons) +
      '.',
    'Independent and production verifier disagreements ' + disagreements.length + '.',
    '',
    'Deterministic mode exercises software behavior with scripted replies. Live mode evaluates one model and configuration on synthetic weather and geocoding. Numeric extraction covers a finite set of measurements and times. Qualitative reasoning and human judgments are outside these metrics.',
    '',
  ];
  const report = [
    ...summary,
    '## Latency distribution',
    '',
    ...metrics.histogram.map(
      ({ upper, count }) =>
        '- Up to ' + (upper === null ? 'unbounded' : upper + ' ms') + ' · ' + count,
    ),
    '',
    '## Verifier disagreements',
    '',
    ...(disagreements.length
      ? disagreements.map(({ id, turn, kind }) => '- ' + id + ' turn ' + turn + ' · ' + kind)
      : ['None.']),
    '',
    '## Failed expectations and unsupported claims',
    '',
    ...failed
      .slice(0, 20)
      .flatMap((item) => [
        '### ' + item.id,
        '',
        item.question,
        '',
        ...[...item.failures, ...item.hardFailures].map((failure) => '- ' + failure),
        '',
        ...item.turns.flatMap((turn) => [
          turn.text,
          '',
          ...turn.claims
            .filter(({ grounded }) => !grounded)
            .map(
              (claim) =>
                '- ' + cell(claim.text) + ' · nearest truth ' + (claim.nearest?.value ?? 'none'),
            ),
          '',
        ]),
      ]),
  ];
  await mkdir(directory, { recursive: true });
  await Promise.all([
    writeFile(
      resolve(directory, 'results.jsonl'),
      outcomes.map((item) => JSON.stringify(item)).join('\n') + '\n',
    ),
    writeFile(
      resolve(directory, 'summary.json'),
      JSON.stringify({ profile, meta, metrics, thresholds }, null, 2) + '\n',
    ),
    writeFile(
      resolve(directory, 'report.md'),
      await format(report.join('\n'), { parser: 'markdown' }),
    ),
    writeFile(
      resolve(directory, 'junit.xml'),
      '<?xml version="1.0" encoding="UTF-8"?>\n<testsuite name="AI evaluation" tests="' +
        outcomes.length +
        '" failures="' +
        failed.filter((item) => !item.informational || item.hardFailures.length).length +
        '">\n' +
        outcomes
          .map(
            (item) =>
              '<testcase classname="' +
              xml(item.category) +
              '" name="' +
              xml(item.id) +
              '">' +
              (!item.passed && (!item.informational || item.hardFailures.length)
                ? '<failure>' +
                  xml([...item.failures, ...item.hardFailures].join('\n')) +
                  '</failure>'
                : '') +
              '</testcase>',
          )
          .join('\n') +
        '\n</testsuite>\n',
    ),
  ]);
  if (writeSummary) {
    const output = new URL(
      '../../../docs/evals/' + (profile === 'live' ? 'summary-live.md' : 'summary.md'),
      import.meta.url,
    );
    await mkdir(new URL('./', output), { recursive: true });
    await writeFile(output, await format(summary.join('\n'), { parser: 'markdown' }));
  }
  console.table(thresholds.map((row) => ({ ...row, value: metricValue(row.value) })));
  console.table(metrics.categories);
  console.log('Report ' + directory);
  if (failed.length)
    console.log(failed.map((item) => [item.id, ...item.failures, ...item.hardFailures]));
  return thresholds.every(({ passed }) => passed);
}
