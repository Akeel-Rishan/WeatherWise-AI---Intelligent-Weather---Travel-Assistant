import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { env } from '../../../config/env.js';
import {
  commonErrors,
  jsonResponse,
  openApiRegistry,
  successEnvelope,
} from '../../../docs/openapi.js';
import { validate } from '../../../middleware/validate.js';
import { AppError } from '../../../utils/AppError.js';
import {
  getSummary,
  postDevSummary,
  summaryDevRequest,
  summaryRequest,
} from './summary.controller.js';
import { summaryQuery, summaryResponse } from './summary.schemas.js';

export function createSummaryRouter(devEnabled: boolean, max = env.SUMMARY_RATE_LIMIT_MAX) {
  const router = Router();
  const limiter = rateLimit({
    windowMs: 60_000,
    limit: max,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, _res, next) =>
      next(new AppError('RATE_LIMITED', 'Too many summary requests. Try again later.')),
  });
  router.use(
    devEnabled ? ['/summary', '/dev/summary'] : ['/summary'],
    (_req, res, next) => {
      res.set('Cache-Control', 'no-store');
      next();
    },
    limiter,
  );
  router.get('/summary', validate(summaryRequest), getSummary);
  if (devEnabled) router.post('/dev/summary', validate(summaryDevRequest), postDevSummary);
  return router;
}
openApiRegistry.registerPath({
  method: 'get',
  path: '/api/ai/summary',
  tags: ['AI'],
  summary: 'Get a daily weather summary',
  description:
    'Returns a grounded narration or an automatic forecast summary. Responses include X-Cache (HIT, MISS or COALESCED).',
  request: { query: summaryQuery },
  responses: {
    200: jsonResponse('Weather summary', successEnvelope(summaryResponse)),
    400: commonErrors[400],
    429: commonErrors[429],
    502: commonErrors[502],
    504: commonErrors[504],
  },
});
