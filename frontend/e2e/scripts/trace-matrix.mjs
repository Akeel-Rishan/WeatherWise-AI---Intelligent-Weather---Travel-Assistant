import { readdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join, relative } from 'node:path';
import { format } from 'prettier';
import ts from 'typescript';

const stories = Array.from(
  { length: 15 },
  (_, index) => 'US-' + String(index + 1).padStart(2, '0'),
);
const features = Array.from({ length: 12 }, (_, index) => 'F' + String(index + 1).padStart(2, '0'));
const priority = new Set([
  'US-01',
  'US-02',
  'US-04',
  'US-05',
  'US-06',
  'US-07',
  'US-08',
  'US-14',
  'US-15',
  'F01',
  'F02',
  'F08',
  'F09',
  'F11',
  'F12',
]);
const tags = /\[(US-\d{2}|F\d{2})\]/gu;

function leadingText(node) {
  if (ts.isStringLiteralLike(node)) return node.text;
  if (ts.isTemplateExpression(node)) return node.head.text;
  if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken)
    return leadingText(node.left);
  return '';
}

export function parseSpec(file, text) {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const tests = [];
  function visit(node) {
    if (
      ts.isCallExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === 'test' &&
      node.arguments.length >= 2
    ) {
      const title = leadingText(node.arguments[0]);
      const call = node.getText(source);
      const quarantined = /@quarantine\b/u.test(call);
      const removal = call.match(/expires\s+(\d{4}-\d{2}-\d{2})/iu)?.[1];
      const issue = call.match(/(?:GH-|#)\d+/u)?.[0];
      const covered = [...title.matchAll(tags)].map((match) => match[1]);
      const line = source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
      tests.push({ title, covered, quarantined, removal, issue, file, line });
      return;
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  return tests;
}

export function traceMatrix(tests, today) {
  const errors = [];
  const quarantined = tests.filter((test) => test.quarantined);
  if (quarantined.length > 3) errors.push('At most three tests may be quarantined.');
  for (const test of quarantined) {
    if (!test.issue || !test.removal || test.removal <= today)
      errors.push('Missing or expired quarantine at ' + test.file + ':' + test.line);
  }
  const rows = [...stories, ...features].map((id) => {
    const entries = tests.filter((test) => !test.quarantined && test.covered.includes(id));
    if (priority.has(id) && !entries.length) errors.push('No active browser test for ' + id);
    return { id, p0: priority.has(id), entries };
  });
  for (const test of tests.filter((entry) => !entry.covered.length))
    errors.push('Missing PRD tag at ' + test.file + ':' + test.line);
  return { rows, errors };
}

async function main() {
  const root = fileURLToPath(new URL('../specs/', import.meta.url));
  const tests = (
    await Promise.all(
      (await readdir(root, { recursive: true }))
        .filter((file) => file.endsWith('.spec.ts'))
        .sort()
        .map(async (file) =>
          parseSpec(
            relative(root, join(root, file)).replaceAll('\\', '/'),
            await readFile(join(root, file), 'utf8'),
          ),
        ),
    )
  ).flat();
  const { rows, errors } = traceMatrix(tests, new Date().toISOString().slice(0, 10));
  const lines = [
    '# E2E traceability',
    '',
    'Active test declarations cover ' +
      rows.filter(({ p0, entries }) => p0 && entries.length).length +
      ' of ' +
      priority.size +
      ' P0 requirements.',
    'Parameterized declarations count once. Browser projects multiply the number of executions.',
    '',
    '| PRD ID | Priority | Declarations | Specs |',
    '| --- | --- | ---: | --- |',
    ...rows.map(
      ({ id, p0, entries }) =>
        '| ' +
        id +
        ' | ' +
        (p0 ? 'P0' : '—') +
        ' | ' +
        entries.length +
        ' | ' +
        (entries
          .map(
            ({ file, line }) =>
              '[\x60' +
              file +
              ':' +
              line +
              '\x60](../../frontend/e2e/specs/' +
              file +
              '#L' +
              line +
              ')',
          )
          .join(', ') || '—') +
        ' |',
    ),
    '',
    'Stories with a single declaration are ' +
      rows
        .filter(({ id, entries }) => id.startsWith('US-') && entries.length === 1)
        .map(({ id }) => id)
        .join(', ') +
      '.',
    '',
  ];
  await writeFile(
    new URL('../../../docs/testing/e2e-traceability.md', import.meta.url),
    await format(lines.join('\n'), { parser: 'markdown' }),
  );
  console.log(lines.slice(0, 5).join('\n'));
  if (errors.length) {
    console.error(errors.join('\n'));
    process.exitCode = 1;
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) await main();
