// Step 25 section 7. Generated OpenAPI and observed Express response contracts.
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import SwaggerParser from '@apidevtools/swagger-parser';
import { Ajv2020 } from 'ajv/dist/2020.js';
import { default as formatsModule } from 'ajv-formats';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { buildTestApp } from '../helpers/app.js';
import { TEST_NOW, withPinnedClock } from '../helpers/clock.js';
import { buildOpenApiDocument } from '../../src/docs/openapi.js';
import undocumented from './undocumented-allowlist.json' with { type: 'json' };

let system: Awaited<ReturnType<typeof buildTestApp>>;
beforeAll(async () => {
  system = await buildTestApp();
});
afterAll(async () => {
  await system?.close();
});

const snapshot = new URL('./openapi.snapshot.json', import.meta.url);
const changelog = new URL('../../../docs/api-changelog.md', import.meta.url);
const contractArtifacts = new URL('../../../reports/testing/contract/', import.meta.url);

type RouterLayer = {
  slash?: boolean;
  matchers: Array<(candidate: string) => false | { path: string }>;
  handle: { stack?: RouterLayer[] };
  route?: { path: string; methods: Record<string, boolean> };
};

function expressRoutes(layers: RouterLayer[], prefix: string, knownPaths: string[]): string[] {
  return layers.flatMap((layer) => {
    if (layer.route) {
      const path = (prefix + layer.route.path).replace(/\/$/, '').replace(/:(\w+)/g, '{$1}');
      return Object.keys(layer.route.methods).map((method) => `${method} ${path}`);
    }
    if (!layer.handle.stack) return [];
    if (layer.slash) return expressRoutes(layer.handle.stack, prefix, knownPaths);

    // Express 5 keeps matching prefixes in functions instead of exposing a mount path.
    const matches = new Set(
      knownPaths
        .filter((path) => path === prefix || path.startsWith(prefix + '/'))
        .flatMap((path) =>
          layer.matchers.flatMap((matcher) => {
            const match = matcher(path.slice(prefix.length));
            return match ? [match.path] : [];
          }),
        ),
    );
    expect(matches.size, `Unknown router mount under ${prefix || '/'}`).toBe(1);
    return expressRoutes(layer.handle.stack, prefix + [...matches][0], knownPaths);
  });
}

function serialize(value: unknown) {
  function sort(item: unknown): unknown {
    if (Array.isArray(item)) return item.map(sort);
    if (item && typeof item === 'object')
      return Object.fromEntries(
        Object.entries(item)
          .sort(([a], [b]) => a.localeCompare(b, 'en'))
          .map(([key, entry]) => [key, sort(entry)]),
      );
    return item;
  }
  return JSON.stringify(sort(value), null, 2) + '\n';
}

function breakingChanges(
  previous: Record<string, unknown>,
  current: Record<string, unknown>,
  path: string[] = [],
): string[] {
  const changes: string[] = [];
  for (const [key, value] of Object.entries(previous)) {
    if (['description', 'example', 'examples', 'summary', 'servers', 'tags'].includes(key))
      continue;
    const next = current[key],
      location = [...path, key];
    if (!(key in current)) {
      changes.push('Removed ' + location.join('.'));
      continue;
    }
    if (key === 'type' && JSON.stringify(value) !== JSON.stringify(next))
      changes.push('Changed type ' + location.join('.'));
    if (
      key === 'enum' &&
      Array.isArray(value) &&
      Array.isArray(next) &&
      value.some((item) => !next.includes(item))
    )
      changes.push('Narrowed enum ' + location.join('.'));
    if (
      value &&
      next &&
      typeof value === 'object' &&
      typeof next === 'object' &&
      !Array.isArray(value) &&
      !Array.isArray(next)
    )
      changes.push(
        ...breakingChanges(
          value as Record<string, unknown>,
          next as Record<string, unknown>,
          location,
        ),
      );
  }
  if (
    Array.isArray(current.required) &&
    current.required.some(
      (item) => !Array.isArray(previous.required) || !previous.required.includes(item),
    )
  )
    changes.push('Added a required property at ' + path.join('.'));
  return changes;
}

it('structurally validates the OpenAPI document and its operation metadata', async () => {
  const document = buildOpenApiDocument();
  const parserInput = JSON.parse(JSON.stringify(document)) as Parameters<
    typeof SwaggerParser.validate
  >[0];
  await expect(SwaggerParser.validate(parserInput)).resolves.toHaveProperty('openapi', '3.1.0');
  const operations = Object.values(document.paths ?? {}).flatMap((path) =>
    [path.get, path.post, path.patch, path.delete].filter((operation) => operation !== undefined),
  );
  const ids = operations.flatMap((op) => (op.operationId ? [op.operationId] : []));
  expect(new Set(ids).size).toBe(ids.length);
  for (const op of operations) {
    expect(op.summary).toBeTruthy();
    expect(op.tags?.length).toBeGreaterThan(0);
    expect(Object.keys(op.responses ?? {}).some((status) => status.startsWith('2'))).toBe(true);
    expect(Object.keys(op.responses ?? {}).some((status) => /^[45]/.test(status))).toBe(true);
  }
});

it('accounts for Express routes in the OpenAPI document or the allowlist', () => {
  const paths = buildOpenApiDocument().paths ?? {};
  const methods = ['get', 'post', 'put', 'patch', 'delete', 'head', 'options', 'trace'] as const;
  const documented = Object.entries(paths).flatMap(([path, operations]) =>
    methods.filter((method) => operations[method]).map((method) => `${method} ${path}`),
  );
  const allowed = Object.entries(undocumented).map(([operation, reason]) => {
    expect(reason.trim().length).toBeGreaterThan(0);
    return operation;
  });
  const knownPaths = [
    ...Object.keys(paths),
    ...allowed.map((operation) => operation.split(' ')[1]),
  ];
  const router = system.app.router as unknown as { stack: RouterLayer[] };
  expect(expressRoutes(router.stack, '', knownPaths).sort()).toEqual(
    [...documented, ...allowed].sort(),
  );
});

it('detects a removed response property as a breaking change', () => {
  const previous = {
    components: { schemas: { Result: { properties: { value: { type: 'number' } } } } },
  };
  const modified = { components: { schemas: { Result: { properties: {} } } } };
  expect(breakingChanges(previous, modified)).toEqual([
    'Removed components.schemas.Result.properties.value',
  ]);
});

it('preserves the OpenAPI snapshot and requires an acknowledgement for breaking changes', async () => {
  const current = JSON.parse(serialize(buildOpenApiDocument())) as Record<string, unknown>;
  const original = await readFile(snapshot, 'utf8').catch((error: NodeJS.ErrnoException) => {
    if (error.code === 'ENOENT' && process.env.UPDATE_OPENAPI_SNAPSHOT === '1') return '';
    throw error;
  });
  const base = process.env.OPENAPI_BASE_SNAPSHOT
    ? await readFile(process.env.OPENAPI_BASE_SNAPSHOT, 'utf8')
    : original;
  const changes = base ? breakingChanges(JSON.parse(base), current) : [];
  const next = serialize(current);
  if (changes.length || next !== original) {
    await mkdir(contractArtifacts, { recursive: true });
    await writeFile(new URL('openapi.actual.json', contractArtifacts), next);
    await writeFile(new URL('breaking-changes.txt', contractArtifacts), changes.join('\n'));
  }
  if (changes.length) {
    const hash = createHash('sha256').update(base).digest('hex');
    expect(await readFile(changelog, 'utf8'), changes.join('\n')).toContain('BREAKING-ACK:' + hash);
  }
  if (process.env.UPDATE_OPENAPI_SNAPSHOT === '1') await writeFile(snapshot, next);
  else
    expect(next, 'Review the document and use UPDATE_OPENAPI_SNAPSHOT=1 to refresh.').toBe(
      original,
    );
});

function schemaFor(path: string, status: number) {
  const document = buildOpenApiDocument();
  const response = document.paths?.[path]?.get?.responses?.[String(status)];
  if (!response) throw new Error('Undocumented response ' + status + ' ' + path);
  const resolved =
    '$ref' in response
      ? document.components?.responses?.[response.$ref.split('/').at(-1) ?? '']
      : response;
  const schema =
    resolved && 'content' in resolved ? resolved.content?.['application/json']?.schema : undefined;
  if (!schema) throw new Error('No JSON schema for ' + status + ' ' + path);
  const rewrite = (value: unknown) =>
    JSON.parse(JSON.stringify(value).replaceAll('#/components/schemas/', '#/$defs/'));
  return { ...rewrite(schema), $defs: rewrite(document.components?.schemas ?? {}) };
}

it.each([
  ['/api/health', {}, 200],
  ['/api/health/ready', {}, 200],
  ['/api/ai/status', {}, 200],
  ['/api/activities', {}, 200],
  ['/api/locations/search', { q: 'London' }, 200],
  ['/api/locations/reverse', { lat: 7.2906, lon: 80.6337 }, 200],
  ['/api/locations/search', { q: 'a' }, 400],
  ['/api/locations/reverse', { lat: 91, lon: 80.6337 }, 400],
  ['/api/weather/current', { lat: 6.9271, lon: 79.8612 }, 200],
  ['/api/weather/overview', { lat: 6.9271, lon: 79.8612 }, 200],
  ['/api/weather/hourly', { lat: 6.9271, lon: 79.8612 }, 200],
  ['/api/weather/forecast', { lat: 6.9271, lon: 79.8612 }, 200],
  ['/api/weather/overview', { lat: 91, lon: 79.8612 }, 400],
  ['/api/weather/overview', { lon: 79.8612 }, 400],
] as const)(
  'matches the documented JSON response at %s with status %s',
  async (path, query, status) => {
    await withPinnedClock(TEST_NOW, async () => {
      const response = await system.request
        .get(path)
        .query(query)
        .expect(status)
        .expect('content-type', /application\/json/);
      const ajv = new Ajv2020({ strict: true });
      const addFormats = formatsModule as unknown as (target: Ajv2020) => void;
      addFormats(ajv);
      ajv.addKeyword('example');
      const validate = ajv.compile(schemaFor(path, status));
      expect(validate(response.body), JSON.stringify(validate.errors)).toBe(true);
      expect(validate({ ...response.body, success: 'yes' })).toBe(false);
    });
  },
);
