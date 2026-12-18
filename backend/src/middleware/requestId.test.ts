import express from 'express';
import request from 'supertest';
import { expect, it } from 'vitest';
import { z } from 'zod';

import { requestId } from './requestId.js';

const app = express();
app.use(requestId);
app.get('/', (_req, res) => {
  res.json({ requestId: res.locals.requestId });
});

it('generates a UUID and exposes it in the response header', async () => {
  const response = await request(app).get('/').expect(200);
  expect(z.uuid().parse(response.headers['x-request-id'])).toBe(response.body.requestId);
});

it('echoes a valid caller-provided ID', async () => {
  const response = await request(app)
    .get('/')
    .set('X-Request-Id', 'client:request-123')
    .expect(200);
  expect(response.headers['x-request-id']).toBe('client:request-123');
  expect(response.body.requestId).toBe('client:request-123');
});

it.each(['a'.repeat(129), 'invalid with spaces'])(
  'replaces a malformed ID with a UUID',
  async (value) => {
    const response = await request(app).get('/').set('X-Request-Id', value).expect(200);
    const generated = z.uuid().parse(response.headers['x-request-id']);
    expect(generated).not.toBe(value);
    expect(response.body.requestId).toBe(generated);
  },
);
