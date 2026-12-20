import { expect, it, vi } from 'vitest';
import { z } from 'zod';
import { toGeminiSchema } from '../llm/schema-convert.js';
import { aiTools } from './index.js';
import { createToolRegistry, defineTool, resultBytes } from './registry.js';
import type { ToolContext } from './types.js';

const context = (): ToolContext => ({
  unit: 'fahrenheit',
  locale: 'en',
  now: () => new Date(),
  budget: { remaining: 6 },
});
const sample = (handler: () => Promise<never>) =>
  defineTool({
    name: 'sample',
    description: 'Read sample data',
    inputSchema: z.strictObject({ q: z.string() }),
    handler,
  });

it('lists ten plain read-only schemas that preserve required fields and descriptions', () => {
  const declarations = aiTools.list();
  expect(declarations.map((tool) => tool.name)).toEqual([
    'resolveLocation',
    'getCurrentWeather',
    'getWeatherForecast',
    'getHourlyForecast',
    'getHistoricalWeather',
    'getSavedWeather',
    'calculateActivityScore',
    'findBestTimeWindow',
    'compareDestinations',
    'generateTravelRecommendations',
  ]);
  for (const tool of declarations) {
    expect(tool.name).not.toMatch(/^(create|update|delete|save|remove|write)/i);
    expect(JSON.stringify(tool.parameters)).not.toMatch(/"(oneOf|anyOf|allOf)"/);
    const schema = toGeminiSchema(tool.parameters);
    expect(schema.required).toEqual(
      Array.isArray(tool.parameters.required) && tool.parameters.required.length
        ? tool.parameters.required
        : undefined,
    );
    expect(JSON.stringify(schema)).not.toMatch(/"(\$schema|\$ref|additionalProperties|format)"/);
    for (const field of Object.values(
      schema.properties as Record<string, { description?: string }>,
    ))
      expect(field.description).toEqual(expect.any(String));
  }
  expect(
    toGeminiSchema({
      type: 'object',
      properties: { key: { $ref: '#/$defs/key' } },
      $defs: { key: { type: 'string', description: 'Input' } },
    }),
  ).toEqual({ type: 'object', properties: { key: { type: 'string', description: 'Input' } } });
});

it('rejects unknown names and invalid arguments and enforces the ceiling across concurrent attempts', async () => {
  const handler = vi.fn(async () => {
    throw new Error('internal secret');
  });
  const registry = createToolRegistry([sample(handler)], {
    maxCalls: 4,
    timeoutMs: 50,
    maxBytes: 1000,
  });
  const ctx = context();
  await expect(registry.execute('privateUnknown', {}, ctx)).resolves.toMatchObject({
    error: { code: 'INVALID_ARGUMENTS', message: 'Unknown tool.' },
  });
  await expect(
    registry.execute('sample', { q: 'ok', unit: 'fahrenheit' }, ctx),
  ).resolves.toMatchObject({
    error: { code: 'INVALID_ARGUMENTS', message: expect.stringContaining('Unexpected fields') },
  });
  await expect(registry.execute('sample', { q: 123 }, ctx)).resolves.toMatchObject({
    error: { code: 'INVALID_ARGUMENTS' },
  });
  const [first, second] = await Promise.all([
    registry.execute('sample', { q: 'ok' }, ctx),
    registry.execute('sample', { q: 'ok' }, ctx),
  ]);
  expect(first).toMatchObject({ error: { code: 'INTERNAL' } });
  expect(JSON.stringify(first)).not.toContain('internal secret');
  expect(second).toMatchObject({ error: { code: 'TOOL_BUDGET_EXCEEDED' } });
  expect(handler).toHaveBeenCalledOnce();
});

it('aborts the tool signal and bounds oversized results', async () => {
  const timeout = defineTool({
    name: 'slow',
    description: 'Test cancellation',
    inputSchema: z.strictObject({}),
    handler: (_args, ctx) =>
      new Promise<never>((_, reject) =>
        ctx.signal?.addEventListener('abort', () => reject(new Error('Stopped')), { once: true }),
      ),
  });
  const result = defineTool({
    name: 'large',
    description: 'Test output truncation',
    inputSchema: z.strictObject({}),
    async handler() {
      return { ok: true, data: { text: 'x'.repeat(2000) }, meta: { sources: [] } };
    },
    *degrade(value) {
      yield { ...value, data: { text: 'short' }, notes: ['Shortened'] };
    },
  });
  const registry = createToolRegistry([timeout, result], {
    maxCalls: 6,
    timeoutMs: 15,
    maxBytes: 200,
  });
  await expect(registry.execute('slow', {}, context())).resolves.toMatchObject({
    error: { code: 'TOOL_TIMEOUT' },
  });
  const compact = await registry.execute('large', {}, context());
  expect(compact).toMatchObject({ ok: true, notes: ['Shortened'] });
  expect(resultBytes(compact)).toBeLessThanOrEqual(200);
  const tiny = createToolRegistry([result], { maxCalls: 6, timeoutMs: 30, maxBytes: 60 });
  await expect(tiny.execute('large', {}, context())).resolves.toMatchObject({
    error: { code: 'OUTPUT_TOO_LARGE' },
  });
});
