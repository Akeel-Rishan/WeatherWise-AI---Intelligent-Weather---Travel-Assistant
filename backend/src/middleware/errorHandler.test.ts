import express from 'express';
import request from 'supertest';
import { afterEach, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { env } from '../config/env.js';
import { Prisma } from '../generated/prisma/client.js';
import { AppError } from '../utils/AppError.js';
import { logger } from '../utils/logger.js';
import { errorHandler } from './errorHandler.js';
import { requestId } from './requestId.js';

function failingApp(failure: () => unknown) {
  const app = express();
  app.use(requestId);
  app.use(express.json());
  app.all('/failure', async () => {
    throw failure();
  });
  app.use(errorHandler);
  return app;
}

afterEach(() => {
  env.NODE_ENV = 'test';
  vi.restoreAllMocks();
});

it('maps an AppError and logs the rejected request at warn level', async () => {
  const warn = vi.spyOn(logger, 'warn');
  const app = failingApp(() => AppError.notFound('No matching item'));
  const response = await request(app).get('/failure').expect(404);

  expect(response.body).toEqual({
    success: false,
    error: { code: 'NOT_FOUND', message: 'No matching item' },
    requestId: response.headers['x-request-id'],
  });
  expect(warn).toHaveBeenCalledWith(
    { statusCode: 404, code: 'NOT_FOUND', requestId: response.headers['x-request-id'] },
    'Request rejected',
  );
});

it('maps a thrown ZodError to VALIDATION_ERROR', async () => {
  const app = failingApp(() => z.object({ item: z.string() }).parse({ item: 42 }));
  const response = await request(app).get('/failure').expect(400);

  expect(response.body.error).toEqual({
    code: 'VALIDATION_ERROR',
    message: 'Invalid request',
    details: [{ path: 'item', message: expect.any(String) }],
  });
});

it('returns BAD_REQUEST with the correlation ID when the JSON parser rejects malformed input', async () => {
  const app = failingApp(() => new Error('route must not run'));
  const response = await request(app)
    .post('/failure')
    .set('Content-Type', 'application/json')
    .set('X-Request-Id', 'malformed-json-test')
    .send('{bad')
    .expect(400);

  expect(response.body).toEqual({
    success: false,
    error: { code: 'BAD_REQUEST', message: 'Malformed JSON' },
    requestId: 'malformed-json-test',
  });
});

it.each([
  { prismaCode: 'P2002', status: 409, code: 'CONFLICT' },
  { prismaCode: 'P2025', status: 404, code: 'NOT_FOUND' },
  { prismaCode: 'P2003', status: 500, code: 'DATABASE_ERROR' },
])(
  'maps Prisma $prismaCode to $code without sharing driver details',
  async ({ prismaCode, status, code }) => {
    const app = failingApp(
      () =>
        new Prisma.PrismaClientKnownRequestError('private database message', {
          code: prismaCode,
          clientVersion: 'test',
          meta: { target: ['private_column'] },
        }),
    );
    const response = await request(app).get('/failure').expect(status);

    expect(response.body.error).toEqual({ code, message: expect.any(String) });
    expect(response.text).not.toContain('private');
  },
);

it.each(['production', 'development'] as const)(
  'exposes safe stack frames only in development (%s)',
  async (mode) => {
    env.NODE_ENV = mode;
    const logError = vi.spyOn(logger, 'error');
    const app = failingApp(() => new Error('private exception message'));
    const response = await request(app).get('/failure').expect(500);

    expect(response.body.error).toEqual({
      code: 'INTERNAL_ERROR',
      message: 'An unexpected server error occurred.',
      ...(mode === 'development' && { details: { stack: expect.stringContaining('at ') } }),
    });
    expect(response.text).not.toContain('private exception message');
    expect(logError).toHaveBeenCalledWith(
      expect.objectContaining({ code: 'INTERNAL_ERROR' }),
      'Request failed',
    );
  },
);
