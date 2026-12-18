import express from 'express';
import request from 'supertest';
import { expect, expectTypeOf, it } from 'vitest';
import { z } from 'zod';

import { errorHandler } from './errorHandler.js';
import { requestId } from './requestId.js';
import { validate, type ValidatedHandler } from './validate.js';

const schemas = {
  body: z.object({ filters: z.object({ name: z.string().trim().min(1) }) }),
  query: z.object({ limit: z.coerce.number().int().positive() }),
  params: z.object({ id: z.coerce.number().int().positive() }),
};

const echo: ValidatedHandler<typeof schemas> = (req, res) => {
  expectTypeOf(res.locals.validated.query.limit).toEqualTypeOf<number>();
  expectTypeOf(res.locals.validated.params.id).toEqualTypeOf<number>();
  res.json({ validated: res.locals.validated, rawLimit: req.query.limit });
};

const app = express();
app.use(requestId);
app.use(express.json());
app.post('/probe/:id', validate(schemas), echo);
app.use(errorHandler);

it('attaches parsed, typed body, query, and params without replacing the Express query getter', async () => {
  const response = await request(app)
    .post('/probe/9?limit=4')
    .send({ filters: { name: ' WeatherWise ' }, extra: 'ignored' })
    .expect(200);

  expect(response.body).toEqual({
    validated: {
      body: { filters: { name: 'WeatherWise' } },
      query: { limit: 4 },
      params: { id: 9 },
    },
    rawLimit: '4',
  });
});

it.each([
  { source: 'body', path: 'filters.name', url: '/probe/9?limit=4', name: '' },
  { source: 'query', path: 'limit', url: '/probe/9?limit=-1', name: 'valid' },
  { source: 'params', path: 'id', url: '/probe/invalid?limit=4', name: 'valid' },
])('reports a dotted issue path and the $source source', async ({ source, path, url, name }) => {
  const response = await request(app).post(url).send({ filters: { name } }).expect(400);

  expect(response.body).toEqual({
    success: false,
    error: {
      code: 'VALIDATION_ERROR',
      message: 'Invalid request',
      details: [{ path, source, message: expect.any(String) }],
    },
    requestId: response.headers['x-request-id'],
  });
});
