import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { env } from '../../config/env.js';
import {
  commonErrors,
  jsonResponse,
  openApiRegistry,
  successEnvelope,
} from '../../docs/openapi.js';
import { validate } from '../../middleware/validate.js';
import { AppError } from '../../utils/AppError.js';
import { getCatalog, getPlan, planRequest } from './plan.controller.js';
import { catalogResponse, planQuery, planResponse } from './plan.schemas.js';

export function createActivityRouter(limit = env.ACTIVITY_RATE_LIMIT_MAX) {
  const router = Router();
  router.use(
    rateLimit({
      windowMs: 60_000,
      limit,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      handler: (_req, _res, next) =>
        next(new AppError('RATE_LIMITED', 'Too many activity requests. Try again later.')),
    }),
  );
  router.get('/', getCatalog);
  router.get('/plan', validate(planRequest), getPlan);
  return router;
}
openApiRegistry.registerPath({
  method: 'get',
  path: '/api/activities',
  tags: ['Activities'],
  summary: 'List activity profiles',
  responses: {
    200: jsonResponse('Activity catalog', successEnvelope(catalogResponse)),
    429: commonErrors[429],
  },
});
const planEnvelope = successEnvelope(planResponse);
const planContent = jsonResponse('Activity plan and seven-day outlook', planEnvelope);
openApiRegistry.registerPath({
  method: 'get',
  path: '/api/activities/plan',
  tags: ['Activities'],
  summary: 'Score activity windows',
  description:
    'Deterministic hourly and window scores in the location’s local time. Example: lat=6.9271&lon=79.8612&activity=cricket.',
  request: { query: planQuery },
  responses: {
    200: {
      ...planContent,
      content: {
        'application/json': {
          schema: planEnvelope,
          examples: {
            colombo: {
              summary: 'Selected response fields for cricket in Colombo',
              value: {
                success: true,
                data: {
                  activity: {
                    id: 'cricket',
                    label: 'Cricket',
                    iconKey: 'Trophy',
                    durationHours: 3,
                  },
                  location: { latitude: 6.9271, longitude: 79.8612, timezone: 'Asia/Colombo' },
                  date: '2026-12-21',
                  unit: 'celsius',
                  summary: {
                    score: 76,
                    label: 'highly_suitable',
                    bestWindow: { start: '08:00', end: '11:00', score: 76 },
                  },
                  blocks: [{ start: '08:00', end: '10:00', score: 76 }],
                  hours: [{ time: '08:00', eligible: true, score: 76 }],
                },
              },
            },
          },
        },
      },
    },
    400: commonErrors[400],
    429: commonErrors[429],
    502: commonErrors[502],
    504: commonErrors[504],
  },
});
