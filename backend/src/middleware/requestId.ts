import { randomUUID } from 'node:crypto';

import type { RequestHandler } from 'express';
import { z } from 'zod';

import { REQUEST_ID_HEADER } from '../config/constants.js';

export const requestIdSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9._:-]+$/);

export const requestId: RequestHandler = (req, res, next) => {
  const incoming = requestIdSchema.safeParse(req.get(REQUEST_ID_HEADER));
  const id = incoming.success ? incoming.data : randomUUID();

  req.id = id;
  res.locals.requestId = id;
  res.setHeader(REQUEST_ID_HEADER, id);
  next();
};
