import { Ajv2020 } from 'ajv/dist/2020.js';
import formatsModule from 'ajv-formats';
import { z } from 'zod';

export function liveOrigin(value: string | undefined, local = false) {
  let origin: URL;
  try {
    origin = new URL(value ?? '');
  } catch {
    throw new Error('Set LIVE_API_URL and LIVE_WEB_URL to service origins.');
  }
  if (
    origin.username ||
    origin.password ||
    origin.pathname !== '/' ||
    origin.search ||
    origin.hash ||
    (origin.protocol !== 'https:' &&
      !(
        local &&
        origin.protocol === 'http:' &&
        ['127.0.0.1', 'localhost'].includes(origin.hostname)
      ))
  )
    throw new Error('Live check URLs must be exact HTTPS origins or loopback in local mode.');
  return origin.origin;
}

export type Row = { check: string; result: string; ms: number };
export function smokeTable(rows: Row[]) {
  return [
    '| Check | Result | ms |',
    '| --- | --- | ---: |',
    ...rows.map(
      ({ check, result, ms }) =>
        '| ' + [check, result.replaceAll('|', '\\|'), ms].join(' | ') + ' |',
    ),
  ].join('\n');
}

const shape = z.object({
  openapi: z.string().startsWith('3.1.'),
  components: z.unknown(),
  paths: z.record(
    z.string(),
    z.object({
      get: z
        .object({
          responses: z.object({
            '200': z
              .object({
                content: z.object({ 'application/json': z.object({ schema: z.unknown() }) }),
              })
              .optional(),
          }),
        })
        .optional(),
    }),
  ),
});
export function responseValidator(document: unknown, path: string) {
  const parsed = shape.parse(document);
  const schema = parsed.paths[path]?.get?.responses['200']?.content['application/json'].schema;
  if (!schema || typeof schema !== 'object')
    throw new Error('Missing OpenAPI JSON response schema.');
  const ajv = new Ajv2020({ strict: false });
  const addFormats = formatsModule as unknown as (target: Ajv2020) => void;
  addFormats(ajv);
  return ajv.compile({ ...schema, components: parsed.components });
}

export function recordsForTag(body: unknown, tag: string) {
  const records = z
    .object({
      data: z
        .object({ items: z.array(z.object({ id: z.uuid(), notes: z.string().nullable() })) })
        .optional(),
    })
    .safeParse(body);
  return (
    records.data?.data?.items.filter(({ notes }) => notes?.startsWith(tag)).map(({ id }) => id) ??
    []
  );
}
