import { readFileSync } from 'node:fs';

import {
  extendZodWithOpenApi,
  OpenAPIRegistry,
  OpenApiGeneratorV31,
} from '@asteasolutions/zod-to-openapi';
import { z } from 'zod';

import { ERROR_STATUS, REQUEST_ID_HEADER } from '../config/constants.js';
import { env } from '../config/env.js';
import { requestIdSchema } from '../middleware/requestId.js';
import { routeMeta } from './route-meta.js';

extendZodWithOpenApi(z);
export const openApiRegistry = new OpenAPIRegistry();

export function successEnvelope<T extends z.ZodType>(data: T) {
  return z.object({ success: z.literal(true), data });
}

export const errorEnvelope = openApiRegistry.register(
  'ErrorEnvelope',
  z.object({
    success: z.literal(false),
    error: z.object({
      code: z.enum(Object.keys(ERROR_STATUS)),
      message: z.string(),
      details: z.unknown().optional(),
    }),
    requestId: requestIdSchema,
  }),
);

const responseHeaders = {
  [REQUEST_ID_HEADER]: {
    description: 'Correlation identifier for the response and its server log.',
    schema: { type: 'string' as const, maxLength: 128 },
  },
};

function registerErrorResponse(name: string, description: string) {
  return openApiRegistry.registerComponent('responses', name, {
    description,
    headers: responseHeaders,
    content: {
      'application/json': { schema: { $ref: '#/components/schemas/ErrorEnvelope' } },
    },
  }).ref;
}

export const commonErrors = {
  400: registerErrorResponse('BadRequest', 'The request could not be parsed or validated.'),
  404: registerErrorResponse('NotFound', 'The route or requested resource was not found.'),
  429: registerErrorResponse('RateLimited', 'The request rate limit was exceeded.'),
  500: registerErrorResponse('InternalError', 'The API could not complete the request.'),
  502: registerErrorResponse('UpstreamError', 'An upstream service failed.'),
  503: registerErrorResponse('ServiceUnavailable', 'The API or a dependency is unavailable.'),
  504: registerErrorResponse('UpstreamTimeout', 'An upstream service timed out.'),
};

export function jsonResponse<T extends z.ZodType>(description: string, schema: T) {
  return { description, headers: responseHeaders, content: { 'application/json': { schema } } };
}

const packageFile = readFileSync(new URL('../../package.json', import.meta.url), 'utf8');
const { version, author, homepage, license } = z
  .object({ version: z.string(), author: z.string(), homepage: z.url(), license: z.string() })
  .parse(JSON.parse(packageFile));
export const apiVersion = version;

export function buildOpenApiDocument() {
  const document = new OpenApiGeneratorV31(openApiRegistry.definitions).generateDocument({
    openapi: '3.1.0',
    info: {
      title: 'WeatherWise AI API',
      version,
      description:
        'Weather forecasts, saved history, deterministic planning, and a grounded assistant. This public demo has no account authentication.',
      contact: { name: author, url: homepage },
      license: { name: license, identifier: license },
    },
    externalDocs: {
      description: 'API conventions, examples, and error handling',
      url: homepage.replace(/#readme$/u, '/blob/main/docs/api/index.md'),
    },
    servers: [{ url: env.API_SERVER_URL ?? `http://localhost:${env.PORT}` }],
  });
  const details: Record<string, string> = {
    None: 'Reports process status and release metadata without querying PostgreSQL.',
    Global: 'Reports readiness or provider status using the documented response fields.',
    Location:
      'Coordinates use decimal degrees. Search results include region and timezone metadata when available.',
    Weather:
      'Calendar dates and forecast hours follow the resolved local timezone. Temperature unit affects presentation.',
    Historical:
      'Use completed local calendar dates in YYYY-MM-DD format. Temperature unit affects presentation.',
    History:
      'Records are shared. The saved snapshot already contains weather readings in its selected temperature unit.',
    'History write':
      'Records use completed local dates. Date, unit and coordinate changes can fetch a replacement snapshot.',
    Export:
      'Returns the selected file format. The filename and media type are carried in standard response headers.',
    Activity:
      'Activity ratings are computed from forecast conditions and the selected activity weights.',
    Travel:
      'Calendar dates use the destination timezone. Scores and packing suggestions are computed from forecast data.',
    Compare:
      'Calendar dates align across destinations. Weather factors follow each destination’s timezone.',
    Summary:
      'Summarizes the selected place forecast. The template mode uses forecasts without calling the model.',
    Chat: 'Replies can include weather cards, clarification, or deterministic fallback. Sessions are instance-local.',
  };
  for (const [path, routes] of Object.entries(document.paths ?? {})) {
    for (const method of ['get', 'post', 'put', 'patch', 'delete'] as const) {
      const operation = routes?.[method];
      const group = routeMeta[`${method.toUpperCase()} ${path}`];
      if (operation && !operation.description && group) operation.description = details[group];
    }
  }
  return document;
}
