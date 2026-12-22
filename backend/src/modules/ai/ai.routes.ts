import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { env } from '../../config/env.js';
import {
  commonErrors,
  jsonResponse,
  openApiRegistry,
  successEnvelope,
} from '../../docs/openapi.js';
import { validate } from '../../middleware/validate.js';
import { AppError } from '../../utils/AppError.js';
import { declarations, devToolRequest, execute, status } from './ai.controller.js';
import { createChatRouter } from './chat/chat.routes.js';
import { createSummaryRouter } from './summary/summary.routes.js';
import { createTravelDevRouter } from '../travel/plan.routes.js';

export function createAiRouter({ ENABLE_AI_DEV_ROUTES, NODE_ENV } = env) {
  const router = Router();
  router.get('/status', status);
  router.use(createChatRouter());
  router.use(createSummaryRouter(ENABLE_AI_DEV_ROUTES && NODE_ENV !== 'production'));
  if (ENABLE_AI_DEV_ROUTES && NODE_ENV !== 'production') {
    router.use(createTravelDevRouter());
    router.use(
      '/dev/tools',
      rateLimit({
        windowMs: 60_000,
        limit: 30,
        standardHeaders: 'draft-8',
        legacyHeaders: false,
        handler: (_req, _res, next) =>
          next(new AppError('RATE_LIMITED', 'Too many requests. Try again later.')),
      }),
      (_req, res, next) => {
        res.set('Cache-Control', 'no-store');
        next();
      },
    );
    router.get('/dev/tools', declarations);
    router.post('/dev/tools/:name', validate(devToolRequest), execute);
  }
  return router;
}

openApiRegistry.registerPath({
  method: 'get',
  path: '/api/ai/status',
  tags: ['AI'],
  summary: 'Check AI configuration',
  description:
    'Reports the configured provider and read-only tool names without calling the model.',
  responses: {
    200: jsonResponse(
      'AI configuration',
      successEnvelope(
        z.object({
          available: z.boolean(),
          provider: z.enum(['gemini', 'mock', 'unconfigured', 'disabled-by-config']),
          model: z.string().nullable(),
          tools: z.array(z.string()),
          limits: z.object({ maxToolCallsPerRequest: z.number().int().positive() }),
          metrics: z.object({
            sessions: z.number(),
            messagesTotal: z.number(),
            globalDailyMessages: z.number(),
            globalDailyRejected: z.number(),
            fallbackTotal: z.number(),
            groundingFailTotal: z.number(),
            avgLatencyMs: z.number(),
            p95LatencyMs: z.number(),
            summariesGenerated: z.number(),
            summaryTemplate: z.number(),
            summaryCacheHits: z.number(),
            summaryGroundingFails: z.number(),
            summaryBudgetHits: z.number(),
            tripOverviewsGenerated: z.number(),
            tripOverviewTemplate: z.number(),
            tripOverviewGroundingFails: z.number(),
          }),
        }),
      ),
    ),
    429: commonErrors[429],
  },
});
