import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRequire } from 'node:module';
import { read, replaceMarker } from './files.js';
import { anchors, relativeIssue } from './links.js';
import { allowedLicense } from './licenses.js';
import { briefLines } from './generate.js';
import { entries } from './check-env.js';
import { parseShots, subtitles } from './shots.js';
import { recipes, targetOrigin } from './cookbook.js';
import { erIssues, placeholders } from './main.js';

test('replaces only the generated marker and rejects duplicate pairs', () => {
  const source = 'before\n<!-- generated:x:start -->\nold\n<!-- generated:x:end -->\nafter';
  const output = replaceMarker(source, 'x', 'new');
  assert.match(output, /^before[^]*new[^]*after$/u);
  assert.throws(() => replaceMarker(source + source, 'x', 'new'));
});
test('checks relative paths, heading anchors and GFM duplicate heading suffixes', () => {
  assert.deepEqual(
    [...anchors('# A heading!\n## A heading!\n```text\n# ignored\n```')],
    ['a-heading', 'a-heading-1'],
  );
  assert.equal(relativeIssue('docs/api/index.md', '../../README.md#quick-start'), undefined);
  assert.match(relativeIssue('docs/api/index.md', '../../README.md#missing') ?? '', /anchor/u);
});
test('reads structured environment comments and rejects undocumented values', () => {
  assert.equal(
    entries('# API port. [optional] [default: 4000]\nPORT=4000')[0].declaredDefault,
    '4000',
  );
  assert.throws(() => entries('PORT=4000'), /structured comment/u);
});
test('finds real placeholders and ignores the official brief generated stamp', () => {
  assert.deepEqual(placeholders('demo.md', '<!-- PLACEHOLDER:VIDEO_URL -->'), [
    'demo.md · VIDEO_URL',
  ]);
  assert.deepEqual(
    briefLines(
      '# Brief\n<!-- generated:verified:start -->\nStamp\n<!-- generated:verified:end -->\n<!-- Add content -->',
    ),
    [],
  );
});
test('detects fields missing from the Prisma picture', () => {
  assert.deepEqual(
    erIssues(read('backend/prisma/schema.prisma'), read('docs/architecture.md')),
    [],
  );
  assert.match(
    erIssues('model Thing {\n String no\n}', '```mermaid\nerDiagram\nThing {\n}\n```').join(' '),
    /no/u,
  );
});
test('checks caption line limits and both storyboard budgets', () => {
  const cut = parseShots(read('docs/demo/script.md'))[0];
  assert.equal(cut.end, 120);
  assert.ok(cut.total <= 270);
  let previous = 0;
  for (const frame of subtitles(cut.shots).trim().split('\n\n')) {
    const [, timing, ...lines] = frame.split('\n');
    const [start, end] = timing
      .split(' --> ')
      .map((time) =>
        time
          .split(/[:,]/u)
          .reduce(
            (total, part, index) => total + Number(part) * [3600000, 60000, 1000, 1][index],
            0,
          ),
      );
    assert.ok(start >= previous && end - start >= 1000 && end <= cut.end * 1000);
    previous = end;
    assert.ok(lines.length <= 2);
    assert.ok(lines.every((line) => line.length <= 42));
  }
});
test('validates license alternatives and copyleft conjunctions', () => {
  assert.equal(allowedLicense('MIT OR GPL-3.0-only'), true);
  assert.equal(allowedLicense('MIT AND LGPL-3.0-or-later'), false);
  assert.equal(allowedLicense('(MIT OR GPL-3.0-only) AND LGPL-3.0-or-later'), false);
  assert.equal(allowedLicense('EPL-2.0'), false);
});
test('parses tagged cookbook recipes and restricts non-hosted origins to loopback', () => {
  assert.ok(recipes(read('docs/api/cookbook.md')).length >= 20);
  assert.throws(() => targetOrigin('local', 'https://example.invalid'));
  assert.equal(targetOrigin('e2e'), 'http://localhost:4100');
});
test('validates static OpenAPI and each generated HTTP and Postman operation', async () => {
  const require = createRequire(new URL('../../backend/package.json', import.meta.url));
  const parser = require('@apidevtools/swagger-parser') as {
    validate(input: string): Promise<unknown>;
  };
  await parser.validate(
    new URL('../../docs/api/openapi.json', import.meta.url).pathname
      .replace(/^\/(?=[A-Za-z]:)/u, '')
      .split('/')
      .map(decodeURIComponent)
      .join('/'),
  );
  const doc = JSON.parse(read('docs/api/openapi.json')) as {
    paths: Record<string, Record<string, unknown>>;
  };
  const http = read('docs/api/requests.http');
  const postman = JSON.parse(read('docs/api/postman_collection.json')) as {
    info: { schema: string };
    variable: { key: string }[];
    item: { item: { request: { method: string; url: string } }[] }[];
  };
  const count = Object.values(doc.paths).reduce(
    (sum, item) =>
      sum + Object.keys(item).filter((key) => /^(get|post|patch|put|delete)$/u.test(key)).length,
    0,
  );
  assert.equal(http.match(/^(GET|POST|PATCH|PUT|DELETE) /gmu)?.length, count);
  assert.equal(postman.item.flatMap((group) => group.item).length, count);
  assert.ok(postman.info.schema.includes('/v2.1.0/'));
  for (const line of http.split('\n').filter((line) => /^(GET|POST|PATCH|PUT|DELETE) /u.test(line)))
    for (const match of line.matchAll(/\{\{(\w+)\}\}/gu))
      assert.ok(postman.variable.some((variable) => variable.key === match[1]));
});
