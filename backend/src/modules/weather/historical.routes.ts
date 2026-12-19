import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';

import { API_PREFIX } from '../../config/constants.js';
import { env } from '../../config/env.js';
import { commonErrors, jsonResponse, openApiRegistry } from '../../docs/openapi.js';
import { validate } from '../../middleware/validate.js';
import { AppError } from '../../utils/AppError.js';
import { historical } from './historical.controller.js';
import { historicalExample } from './historical.examples.js';
import { historicalResponse, historicalValidation } from './historical.schemas.js';

export const historicalRouter = Router();
historicalRouter.get(
  '/',
  (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  },
  rateLimit({
    windowMs: 60_000,
    limit: env.HISTORICAL_RATE_LIMIT_MAX,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, _res, next) =>
      next(new AppError('RATE_LIMITED', 'Too many historical weather requests. Try again later.')),
  }),
  validate(historicalValidation),
  historical,
);

const success = jsonResponse(
  'Historical daily records, statistics and summary. The example uses three days from Colombo.',
  historicalResponse.openapi({
    example: { success: true, data: historicalExample },
  }),
);
openApiRegistry.registerPath({
  method: 'get',
  path: `${API_PREFIX}/weather/historical`,
  tags: ['Weather'],
  summary: 'Get historical weather and statistics for completed local days',
  request: historicalValidation,
  responses: {
    200: {
      ...success,
      headers: {
        ...success.headers,
        'X-Cache': { schema: { type: 'string', enum: ['HIT', 'MISS', 'STALE'] } },
        'Cache-Control': { schema: { type: 'string', enum: ['no-store'] } },
      },
    },
    400: commonErrors[400],
    429: commonErrors[429],
    502: commonErrors[502],
    504: commonErrors[504],
  },
});
