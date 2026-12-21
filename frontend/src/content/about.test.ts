// @vitest-environment node
import { existsSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { inspectAbout as inspectContent } from '../../scripts/check-about.mjs';
import frontend from '../../package.json';
import { ROUTES } from '@/config/navigation';
import {
  ABOUT_SECTIONS,
  CAPABILITIES,
  DATA_SOURCES,
  DEVELOPER,
  PM_ACCELERATOR,
  PRODUCT,
  TECH_STACK,
  getApiDocsUrl,
  hasPlaceholders,
} from './about';

const file = new URL('./about.ts', import.meta.url);
const script = new URL('../../scripts/check-about.mjs', import.meta.url);
const backendManifest = new URL('../../../backend/package.json', import.meta.url);
type Manifest = { dependencies?: Record<string, string>; devDependencies?: Record<string, string> };
const dependencies = (manifest: Manifest) => ({
  ...manifest.dependencies,
  ...manifest.devDependencies,
});
const backend: Manifest | undefined = existsSync(backendManifest)
  ? JSON.parse(readFileSync(backendManifest, 'utf8'))
  : undefined;
const packages = { frontend: dependencies(frontend), backend: dependencies(backend ?? {}) };

it('lists real, unique capabilities and only named application routes', () => {
  expect(CAPABILITIES.map((x) => x.id)).toHaveLength(new Set(CAPABILITIES.map((x) => x.id)).size);
  for (const { href, description } of CAPABILITIES) {
    expect(ROUTES).toContain(href);
    expect(description.length).toBeLessThanOrEqual(160);
  }
  expect(ROUTES).toContain('/history/saved');
  expect(new Set(ABOUT_SECTIONS.map((x) => x.id)).size).toBe(ABOUT_SECTIONS.length);
});

describe('technology stack', () => {
  const items = TECH_STACK.flatMap((group) => [...group.items]);
  it('has only nonempty groups with unique names and verified frontend entries', () => {
    expect(TECH_STACK.every((group) => group.items.length > 0)).toBe(true);
    expect(new Set(items.map((item) => item.name.toLowerCase())).size).toBe(items.length);
    for (const item of items)
      if ('pkg' in item && item.scope === 'frontend')
        expect(packages.frontend).toHaveProperty([item.pkg]);
    for (const name of ['langchain', 'playwright', 'vercel', 'render', 'supabase', 'neon']) {
      if (
        !Object.keys({ ...packages.frontend, ...packages.backend }).some((key) =>
          key.includes(name),
        )
      )
        expect(items.every((item) => !item.name.toLowerCase().includes(name))).toBe(true);
    }
    expect(PRODUCT.version).toBe(frontend.version);
  });
  it.skipIf(!backend)('matches backend package entries (requires ../backend/package.json)', () => {
    for (const item of items)
      if ('pkg' in item && item.scope === 'backend')
        expect(packages.backend).toHaveProperty([item.pkg]);
  });
});

it('validates all declared HTTPS URLs and uses localhost only for development API documentation', () => {
  const links = [
    DEVELOPER.github.url,
    DEVELOPER.repo,
    PM_ACCELERATOR.linkedinUrl,
    ...TECH_STACK.flatMap((group) => group.items.map((item) => item.url)),
    ...DATA_SOURCES.flatMap((source) =>
      'licenseUrl' in source ? [source.url, source.licenseUrl] : [source.url],
    ),
  ];
  for (const link of links) {
    expect(link).toMatch(/^https:\/\/\S+$/);
    expect(new URL(link).hostname).toBeTruthy();
  }
  expect(getApiDocsUrl('')).toBeUndefined();
  expect(getApiDocsUrl('http://example.org')).toBeUndefined();
  expect(getApiDocsUrl('https://example.org/')).toBe('https://example.org/api/docs');
  expect(getApiDocsUrl('http://localhost:4000')).toBe('http://localhost:4000/api/docs');
  expect(getApiDocsUrl('https://name:secret@example.org')).toBeUndefined();
});

it('checks nested placeholders and rejects malformed URLs without changing complete strings', () => {
  expect(
    hasPlaceholders({ nested: ['[[FILL: Example]]', '[[FILL: Example]]', 'Complete'] }),
  ).toEqual(['Example']);
  expect(hasPlaceholders({ description: 'Complete paragraph' })).toEqual([]);
  const source = readFileSync(file, 'utf8');
  const fields = hasPlaceholders([DEVELOPER, PM_ACCELERATOR]);
  expect(inspectContent(source)).toEqual({ placeholders: fields, invalidUrls: [] });
  expect(inspectContent(source.replace(/\[\[FILL:[^\]]+\]\]/g, 'Provided partner text'))).toEqual({
    placeholders: [],
    invalidUrls: [],
  });
  expect(
    inspectContent("const bad = {url: 'http://example.org', repo: 'https://bad host.com'}")
      .invalidUrls,
  ).toHaveLength(2);
});

it('warns locally and enforces strict and CI checks', () => {
  const run = (args: string[], ci: string) =>
    spawnSync(process.execPath, [fileURLToPath(script), ...args], {
      env: { ...process.env, CI: ci, VERCEL: '' },
      encoding: 'utf8',
    });
  const hasGaps = hasPlaceholders([DEVELOPER, PM_ACCELERATOR]).length > 0;
  expect(run(['--prebuild'], '').status).toBe(0);
  expect(run([], '1').status).toBe(hasGaps ? 1 : 0);
  expect(run(['--prebuild'], '1').status).toBe(hasGaps ? 1 : 0);
});
