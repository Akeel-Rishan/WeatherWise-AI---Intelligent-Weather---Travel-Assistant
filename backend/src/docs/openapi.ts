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
const { version } = z.object({ version: z.string() }).parse(JSON.parse(packageFile));

export function buildOpenApiDocument() {
  return new OpenApiGeneratorV31(openApiRegistry.definitions).generateDocument({
    openapi: '3.1.0',
    info: {
      title: 'WeatherWise AI API',
      version,
      description: 'Know the Weather. Plan Smarter. Travel Better.',
    },
    servers: [{ url: env.API_SERVER_URL ?? `http://localhost:${env.PORT}` }],
  });
}
