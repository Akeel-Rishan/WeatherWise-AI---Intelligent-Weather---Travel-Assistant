import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
const reports = resolve(root, 'reports/a11y');
const counts = (list, key) =>
  Object.fromEntries(
    Object.entries(
      list.reduce((table, item) => {
        const value = key(item);
        table[value] = (table[value] ?? 0) + 1;
        return table;
      }, Object.create(null)),
    ).sort((a, b) => b[1] - a[1]),
  );
const clean = (text) =>
  String(text ?? '')
    .replaceAll('|', '\\|')
    .replace(/\s+/g, ' ');

async function readRun(name) {
  const dir = resolve(reports, name);
  const setup = JSON.parse(await readFile(resolve(dir, 'setup.json'), 'utf8'));
  const files = (await readdir(resolve(dir, 'results'))).filter((file) => file.endsWith('.json'));
  const cases = (
    await Promise.all(
      files.map(async (file) => JSON.parse(await readFile(resolve(dir, 'results', file), 'utf8'))),
    )
  ).filter((item) => item.runId === setup.runId);
  return { setup, cases };
}

export async function generateReport(name, runId) {
  const current = await readRun(name).catch(() => null);
  if (!current || (runId && current.setup.runId !== runId)) return;
  const baseline = name === 'baseline' ? null : await readRun('baseline').catch(() => null);
  const { setup, cases } = current;
  const violations = cases.flatMap((item) => item.violations);
  const before = baseline?.cases.flatMap((item) => item.violations) ?? [];
  const byImpact = counts(violations, (item) => item.impact);
  const beforeByImpact = counts(before, (item) => item.impact);
  const byRule = counts(violations, (item) => item.rule);
  const beforeByRule = counts(before, (item) => item.rule);
  const overall = cases.reduce((total, item) => total + item.incomplete.length, 0);
  const comparable = new Map(
    baseline?.cases.map((item) => [
      [item.route, item.state, item.theme, item.viewport.width].join('/'),
      item.violations.length,
    ]),
  );
  const focusExamples = [
    ...new Map(
      cases
        .filter((item) => item.focus && item.viewport.width === 375 && item.theme === 'light')
        .map((item) => [item.route, item]),
    ).values(),
  ];
  const supplemental =
    name === 'final'
      ? (
          await Promise.all(
            ['playground', 'failure-states', 'quick-fixtures'].map(async (run) => {
              const data = await readRun(run).catch(() => null);
              return data?.cases.length ? { run, cases: data.cases } : null;
            }),
          )
        ).filter(Boolean)
      : [];
  const lines = [
    '# Accessibility ' + (name === 'baseline' ? 'baseline' : 'audit'),
    '',
    'Axe results count affected nodes per rendered case. A shared component can account for multiple findings across the matrix.',
    '',
    '- Application ' + setup.base,
    '- Recorded cases ' +
      cases.length +
      ' (' +
      cases.filter((item) => item.ready).length +
      ' reached their ready selector)',
    '- Development playground ' + (setup.development ? 'available' : 'skipped'),
    '- Temporary saved history detail ' + (setup.savedRecord ? 'available' : 'skipped'),
    '- Incomplete axe nodes requiring review ' + overall,
    '',
    '| Impact | Baseline | This run |',
    '| --- | ---: | ---: |',
    ...['critical', 'serious', 'moderate', 'minor', 'unknown'].map(
      (key) =>
        '| ' +
        key +
        ' | ' +
        (baseline ? (beforeByImpact[key] ?? 0) : '—') +
        ' | ' +
        (byImpact[key] ?? 0) +
        ' |',
    ),
    '',
    '## Findings by rule',
    '',
    '| Rule | Baseline | This run |',
    '| --- | ---: | ---: |',
    ...[...new Set([...Object.keys(byRule), ...Object.keys(beforeByRule)])].map(
      (key) =>
        '| ' +
        key +
        ' | ' +
        (baseline ? (beforeByRule[key] ?? 0) : '—') +
        ' | ' +
        (byRule[key] ?? 0) +
        ' |',
    ),
    '',
    '## Route, state, theme and width',
    '',
    '| Route | State | Theme | Width | Baseline axe | This run axe | Ready | Incomplete | Focus stops | Focus flags | 320 px reflow |',
    '| --- | --- | --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | --- |',
    ...cases.map(
      (item) =>
        '| ' +
        [
          item.route,
          item.state,
          item.theme,
          item.viewport.width,
          comparable.get([item.route, item.state, item.theme, item.viewport.width].join('/')) ??
            '—',
          item.violations.length,
          item.ready ? 'Yes' : 'No',
          item.incomplete.length,
          item.focus?.count ?? '—',
          item.focus?.warnings.length ?? '—',
          item.zoom ? (item.zoom.scrollWidth <= item.zoom.width + 1 ? 'Pass' : 'Overflow') : '—',
        ].join(' | ') +
        ' |',
    ),
    '',
    '## Representative keyboard walks',
    '',
    'These examples show the first five stops at 375 px in light mode. Raw results record the full viewport matrix.',
    '',
    '| Route | Stops | First five | Initial flags |',
    '| --- | ---: | --- | --- |',
    ...focusExamples.map(
      (item) =>
        '| ' +
        [
          item.route,
          item.focus.count,
          clean(item.focus.first.map((stop) => stop.name || stop.role).join(' → ')),
          clean(item.focus.warnings.slice(0, 3).join(' · ') || 'None'),
        ].join(' | ') +
        ' |',
    ),
    '',
    '## Incomplete rule totals',
    '',
    ...Object.entries(
      counts(
        cases.flatMap((item) => item.incomplete),
        (item) => item.rule,
      ),
    ).map(([rule, total]) => '- ' + rule + ' ' + total),
    '',
    '## Examples for each violation rule',
    '',
    ...Object.keys(byRule).map((rule) => {
      const item = cases.find((entry) => entry.violations.some((node) => node.rule === rule));
      const node = item.violations.find((entry) => entry.rule === rule);
      return (
        '- ' +
        rule +
        ' · ' +
        item.route +
        ' / ' +
        item.state +
        ' / ' +
        item.theme +
        ' / ' +
        item.viewport.width +
        ' px · `' +
        clean(node.selector.replaceAll('`', '')) +
        '` · ' +
        clean(node.summary) +
        ' [Rule documentation](' +
        node.help +
        ')'
      );
    }),
    ...(supplemental.length
      ? [
          '',
          '## Supplemental scans',
          '',
          '| Run | Cases | Axe | Incomplete |',
          '| --- | ---: | ---: | ---: |',
          ...supplemental.map(
            ({ run, cases }) =>
              '| ' +
              [
                run,
                cases.length,
                cases.flatMap((item) => item.violations).length,
                cases.flatMap((item) => item.incomplete).length,
              ].join(' | ') +
              ' |',
          ),
        ]
      : []),
    '',
    'The run directory under `reports/a11y/` contains raw findings, first focus stops, geometry checks and screenshots.',
    '',
  ];
  const markdown = lines.join('\n');
  await writeFile(resolve(reports, name, 'report.md'), markdown);
  if (['baseline', 'final'].includes(name)) {
    const docs = resolve(root, 'docs/a11y');
    await mkdir(docs, { recursive: true });
    await writeFile(resolve(docs, name + '-report.md'), markdown);
  }
  console.log(
    'Accessibility ' +
      name +
      ': ' +
      cases.length +
      ' cases, ' +
      violations.length +
      ' violations, ' +
      overall +
      ' incomplete. ' +
      JSON.stringify(byImpact),
  );
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await generateReport(process.argv[2] ?? process.env.AUDIT_RUN ?? 'latest');
}
