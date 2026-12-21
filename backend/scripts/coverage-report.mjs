import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { format } from 'prettier';

const root = new URL('../', import.meta.url);
const docs = new URL('../../docs/testing/', import.meta.url);
const mode = process.argv[2] ?? 'final';
const coverageDir = new URL('../reports/testing/' + mode + '/', root);
const summary = JSON.parse(await readFile(new URL('coverage-summary.json', coverageDir), 'utf8'));
const detail = JSON.parse(await readFile(new URL('coverage-final.json', coverageDir), 'utf8'));
const metrics = ['statements', 'lines', 'functions', 'branches'];
const critical =
  /(?:date-range|when-parser|location-ref|stats|summary\.template|units|time|weather-codes|csv|score-hour|windows|reasons|rank|trip-score|slot-mode|packing\/(?:evaluate|quantities|rules)|extract-claims|verify|ranking-check|pack-check|session-store|orchestrator|fallback\/router|errorHandler|middleware\/validate)\.ts$/;
const normalized = (file) => file.replaceAll('\\', '/').split('/src/').at(-1);
const bucket = (file) => {
  const parts = file.split('/');
  return parts[0] === 'modules' ? parts.slice(0, parts[1] === 'ai' ? 3 : 2).join('/') : parts[0];
};
const grouped = {};
const entries = Object.entries(summary).filter(([key]) => key !== 'total');
const targets = [
  ['Global', /./, [85, 85, 85, 78]],
  ['Critical engines', critical, [95, 95, 95, 90]],
  ['Services', /\.service\.ts$/, [85, 85, 85, 78]],
  ['Controllers and routes', /\.(controller|routes)\.ts$/, [80, 80, 80, 70]],
  ['Middleware', /^middleware\//, [90, 90, 90, 85]],
];
for (const [path, counters] of entries) {
  const group = (grouped[bucket(normalized(path))] ??= Object.fromEntries(
    metrics.map((key) => [key, { total: 0, covered: 0 }]),
  ));
  for (const key of metrics) {
    group[key].covered += counters[key].covered;
    group[key].total += counters[key].total;
  }
}
const percent = ({ covered, total }) => (total ? ((100 * covered) / total).toFixed(2) : '—');
const data = {
  Global: summary.total,
  ...Object.fromEntries(Object.entries(grouped).sort(([a], [b]) => a.localeCompare(b))),
};
await mkdir(docs, { recursive: true });
await writeFile(
  new URL('directory-summary.json', coverageDir),
  JSON.stringify(data, null, 2) + '\n',
);
const baseline =
  mode === 'final'
    ? await readFile(new URL('../baseline/directory-summary.json', coverageDir), 'utf8')
        .then(JSON.parse)
        .catch((error) => {
          if (error.code !== 'ENOENT') throw error;
        })
    : undefined;
const lines = [
  '# Backend ' + mode + ' coverage',
  '',
  'Coverage includes unexecuted application files. Counts are from Vitest V8.',
  mode === 'baseline'
    ? 'This run used the pre-existing unit suite before adding tests.'
    : (process.env.COVERAGE_SCOPE ?? 'Scope is the suites selected for this run.'),
  ...(mode === 'baseline'
    ? [
        '',
        'The unit project passed 643 tests in 53 files. The earlier suite used explicit assertions. The expanded lint configuration checks for missing assertions, focused tests and disabled tests.',
      ]
    : []),
  '',
  '| Area | Statements | Lines | Functions | Branches |',
  '| --- | ---: | ---: | ---: | ---: |',
  ...Object.entries(data).map(
    ([key, counts]) =>
      '| ' +
      [
        key,
        ...metrics.map(
          (metric) =>
            (baseline?.[key] ? percent(baseline[key][metric]) + ' → ' : '') +
            percent(counts[metric]),
        ),
      ].join(' | ') +
      ' |',
  ),
  '',
  '## Coverage targets',
  '',
  'Metrics are statements, lines, functions and branches, in that order.',
  '',
  '| Area | Measured | Target | Result |',
  '| --- | --- | --- | --- |',
  ...targets.map(([label, pattern, target]) => {
    const matching = entries.filter(([path]) => pattern.test(normalized(path)));
    const counts = metrics.map((metric) =>
      matching.reduce(
        (total, [, file]) => ({
          covered: total.covered + file[metric].covered,
          total: total.total + file[metric].total,
        }),
        { covered: 0, total: 0 },
      ),
    );
    const passed = counts.every(
      ({ covered, total }, index) => total && 100 * covered >= target[index] * total,
    );
    return (
      '| ' +
      [
        label,
        counts.map(percent).join(' / '),
        target.join(' / '),
        passed ? 'Met' : 'Below target',
      ].join(' | ') +
      ' |'
    );
  }),
  '',
  '## 25 lowest statement coverage files',
  '',
  ...entries
    .filter(([, value]) => value.statements.total > 0)
    .sort(([, a], [, b]) => a.statements.pct - b.statements.pct)
    .slice(0, 25)
    .map(([path, value]) => '- `src/' + normalized(path) + '` ' + percent(value.statements) + '%'),
  '',
  '## Uncovered critical branch locations',
  '',
  ...Object.entries(detail)
    .flatMap(([path, file]) => {
      const relative = normalized(path);
      if (!critical.test(relative)) return [];
      const ranges = Object.entries(file.b).flatMap(([id, hits]) =>
        hits.flatMap((hit, index) => {
          const location = file.branchMap[id].locations[index];
          return hit === 0 && location?.start?.line
            ? [
                location.start.line === location.end?.line
                  ? String(location.start.line)
                  : location.start.line + '–' + location.end?.line,
              ]
            : [];
        }),
      );
      return ranges.length ? ['- `src/' + relative + '` ' + [...new Set(ranges)].join(', ')] : [];
    })
    .sort(),
  '',
];
await writeFile(
  new URL(mode + '-coverage.md', docs),
  await format(lines.join('\n'), { parser: 'markdown', proseWrap: 'preserve' }),
);
console.log(fileURLToPath(new URL(mode + '-coverage.md', docs)));
