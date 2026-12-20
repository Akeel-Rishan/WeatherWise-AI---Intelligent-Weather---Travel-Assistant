import type { IncomingMessage, ServerResponse } from 'node:http';

import cors from 'cors';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';

import { API_PREFIX, JSON_BODY_LIMIT, REQUEST_ID_HEADER } from './config/constants.js';
import { env } from './config/env.js';
import { errorHandler } from './middleware/errorHandler.js';
import { notFound } from './middleware/notFound.js';
import { requestId } from './middleware/requestId.js';
import { createApiRouter } from './routes/index.js';
import { AppError } from './utils/AppError.js';
import { logger } from './utils/logger.js';

export function createApp() {
  const app = express();

  app.use(requestId);
  app.use(
    pinoHttp({
      logger,
      wrapSerializers: false,
      serializers: {
        req: (req: IncomingMessage) => ({ id: req.id, method: req.method }),
        res: (res: ServerResponse) => ({ statusCode: res.statusCode }),
        err: () => ({ type: 'HttpError' }),
      },
      customProps: (req) => ({ requestId: req.id }),
      // Error responses are logged with their normalized code by errorHandler.
      customLogLevel: (_req, res) => (res.statusCode >= 400 ? 'silent' : 'info'),
    }),
  );
  app.use(
    [
      `${API_PREFIX}/history`,
      `${API_PREFIX}/weather/historical/export`,
      `${API_PREFIX}/ai/chat`,
      `${API_PREFIX}/ai/sessions`,
    ],
    (_req, res, next) => {
      res.set('Cache-Control', 'no-store');
      next();
    },
  );
  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN,
      exposedHeaders: [REQUEST_ID_HEADER, 'X-Cache', 'Content-Disposition', 'Retry-After'],
    }),
  );
  app.use(express.json({ limit: JSON_BODY_LIMIT }));
  app.use(
    rateLimit({
      windowMs: env.RATE_LIMIT_WINDOW_MS,
      limit: env.RATE_LIMIT_MAX,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      handler: (_req, _res, next) => {
        next(new AppError('RATE_LIMITED', 'Too many requests. Try again later.'));
      },
    }),
  );
  app.use(API_PREFIX, createApiRouter());
  app.use(notFound);
  app.use(errorHandler);

  return app;
}
