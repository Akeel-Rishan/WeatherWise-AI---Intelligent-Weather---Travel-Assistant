import { routeMeta } from '../../backend/src/docs/route-meta.js';
import { command, exists, root, table, pretty } from './files.js';
import { resolve } from 'node:path';
import type { buildOpenApiDocument } from '../../backend/src/docs/openapi.js';

type Document = ReturnType<typeof buildOpenApiDocument>;
const verbs = ['get', 'post', 'patch', 'put', 'delete'] as const;
const object = (value: unknown): Record<string, unknown> =>
  value !== null && typeof value === 'object' ? (value as Record<string, unknown>) : {};
const sample = (name: string, data: unknown) => {
  const schema = object(data);
  const fallback: Record<string, string> = {
    lat: '6.9271',
    lon: '79.8612',
    q: 'Colombo',
    startDate: '2026-12-01',
    endDate: '2026-12-10',
    activity: 'cricket',
  };
  return String(
    schema.example ??
      fallback[name] ??
      schema.default ??
      (Array.isArray(schema.enum) ? schema.enum[0] : ''),
  );
};
function examples(media: unknown) {
  const value = object(media);
  return Object.entries(object(value.examples))
    .map(([label, entry]) => ({ label, body: object(entry).value }))
    .concat([{ label: 'Example', body: value.example ?? object(value.schema).example }])
    .filter((item) => item.body !== undefined);
}

export function clientArtifacts(spec: Document) {
  const rows: string[][] = [],
    requests: string[] = [];
  const groups = new Map<string, unknown[]>();
  const seen = new Set<string>();
  for (const [path, item] of Object.entries(spec.paths ?? {}))
    for (const method of verbs) {
      const operation = item?.[method];
      if (!operation) continue;
      const verb = method.toUpperCase(),
        id = verb + ' ' + path;
      const tag = operation.tags?.[0];
      if (!tag || !operation.summary || !routeMeta[id])
        throw new Error('Missing operation summary, tag or rate metadata for ' + id);
      seen.add(id);
      const responses = Object.entries(operation.responses ?? {});
      rows.push([
        verb,
        '`' + path + '`',
        tag,
        operation.summary,
        responses
          .filter(([status]) => status.startsWith('2'))
          .map(([status]) => status)
          .join(', '),
        responses
          .filter(([status]) => /^[45]/u.test(status))
          .map(([status]) => status)
          .join(', ') || '—',
        routeMeta[id],
      ]);
      const params = new URLSearchParams();
      for (const parameter of [...(item.parameters ?? []), ...(operation.parameters ?? [])]) {
        if ('$ref' in parameter || parameter.in !== 'query' || !parameter.required) continue;
        const value = parameter.example ?? sample(parameter.name, parameter.schema);
        params.set(parameter.name, String(value));
      }
      const url =
        '{{baseUrl}}' +
        path.replace(/\{(\w+)\}/gu, (_match, name: string) =>
          name === 'id'
            ? path.includes('/sessions/')
              ? '{{sessionId}}'
              : '{{recordId}}'
            : '{{' + name + '}}',
        ) +
        (params.size ? '?' + params.toString() : '');
      const bodyMedia = object(object(object(operation.requestBody).content)['application/json']);
      const body = examples(bodyMedia)[0]?.body;
      if (Object.keys(bodyMedia).length && body === undefined)
        throw new Error('No request example: ' + id);
      const raw = body === undefined ? '' : JSON.stringify(body, null, 2);
      const headers =
        body === undefined ? [] : [{ key: 'Content-Type', value: 'application/json' }];
      const request = {
        method: verb,
        header: headers,
        url,
        description: operation.description ?? operation.summary,
        ...(body !== undefined
          ? { body: { mode: 'raw', raw, options: { raw: { language: 'json' } } } }
          : {}),
      };
      const saved = responses.flatMap(([status, response]) => {
        const content = object(object(response).content);
        return examples(content['application/json']).map(({ label, body }) => ({
          name: label,
          code: Number(status),
          status: object(response).description,
          originalRequest: request,
          header: [{ key: 'Content-Type', value: 'application/json' }],
          body: JSON.stringify(body, null, 2),
        }));
      });
      const create = id === 'POST /api/history';
      const chat = id === 'POST /api/ai/chat';
      const capture = create ? 'recordId' : chat ? 'sessionId' : null;
      const script = capture
        ? [
            'if (pm.response.code >= 200 && pm.response.code < 300) {',
            '  const value = pm.response.json().data.' + (create ? 'id' : 'sessionId') + ';',
            '  if (value) pm.collectionVariables.set("' + capture + '", value);',
            '}',
          ]
        : null;
      const requestItems = groups.get(tag) ?? [];
      requestItems.push({
        name: operation.summary,
        request,
        response: saved,
        ...(script
          ? { event: [{ listen: 'test', script: { type: 'text/javascript', exec: script } }] }
          : {}),
      });
      groups.set(tag, requestItems);
      requests.push(
        [
          '### ' + tag + ' · ' + operation.summary,
          ...(create || chat ? ['# @name ' + (create ? 'createHistory' : 'createChat')] : []),
          verb + ' ' + url,
          ...headers.map((header) => header.key + ': ' + header.value),
          ...(raw ? ['', raw] : []),
        ].join('\n'),
      );
    }
  for (const entry of Object.keys(routeMeta))
    if (!seen.has(entry)) throw new Error('Unused rate metadata: ' + entry);
  return {
    operations: table(
      ['Method', 'Path', 'Tag', 'Summary', 'Success', 'Errors', 'Rate group'],
      rows,
    ),
    openapi: pretty(spec),
    http: [
      '# Generated by npm run docs:api. Use a disposable development server for mutations.',
      '# VS Code REST Client resolves the named responses below. In JetBrains, set the equivalent IDs after sending.',
      '@baseUrl = http://localhost:4000',
      '@recordId = {{createHistory.response.body.$.data.id}}',
      '@sessionId = {{createChat.response.body.$.data.sessionId}}',
      '',
      requests.join('\n\n'),
      '',
    ].join('\n'),
    postman: pretty({
      info: {
        name: 'WeatherWise AI',
        description:
          'Generated by npm run docs:api. Use a disposable development server for mutations.',
        schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
      },
      variable: [
        { key: 'baseUrl', value: 'http://localhost:4000' },
        { key: 'recordId', value: '' },
        { key: 'sessionId', value: '' },
      ],
      item: [...groups].map(([name, item]) => ({ name, item })),
    }),
  };
}

export async function apiArtifacts() {
  // Import the registry in an isolated process configuration. This never opens an HTTP listener.
  Object.assign(process.env, {
    NODE_ENV: 'test',
    PORT: '4000',
    API_SERVER_URL: 'http://localhost:4000',
    DATABASE_URL: 'postgresql://localhost/weatherwise_docs_test',
    NOMINATIM_USER_AGENT: 'WeatherWiseAI/1.0 (contact: docs@example.invalid)',
  });
  if (!exists('backend/src/generated/prisma/client.ts'))
    command(
      process.execPath,
      ['node_modules/prisma/build/index.js', 'generate'],
      resolve(root, 'backend'),
    );
  await import('../../backend/src/routes/index.js');
  const { buildOpenApiDocument } = await import('../../backend/src/docs/openapi.js');
  return clientArtifacts(buildOpenApiDocument());
}
