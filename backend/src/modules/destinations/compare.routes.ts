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
import { compareRequest, postComparison } from './compare.controller.js';
import { compareBody, compareResponse } from './compare.schemas.js';

export function createCompareRouter(limit = env.COMPARE_RATE_LIMIT_MAX) {
  const router = Router();
  router.post(
    '/compare',
    (_req, res, next) => {
      res.set('Cache-Control', 'no-store');
      next();
    },
    rateLimit({
      windowMs: 60_000,
      limit,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      handler: (_req, _res, next) =>
        next(new AppError('RATE_LIMITED', 'Too many comparison requests. Try again later.')),
    }),
    validate(compareRequest),
    postComparison,
  );
  return router;
}
const envelope = successEnvelope(compareResponse);
const success = jsonResponse('Ranked comparison including rows and day matrix', envelope);
openApiRegistry.registerPath({
  method: 'post',
  path: '/api/destinations/compare',
  tags: ['Destinations'],
  summary: 'Compare destination suitability',
  description:
    'Uses the same calendar dates across destinations, with local hours for each destination.',
  request: {
    body: {
      required: true,
      content: {
        'application/json': {
          schema: compareBody,
          example: {
            destinations: [
              { name: 'Ella', latitude: 6.8756, longitude: 81.0463 },
              { name: 'Kandy', latitude: 7.2906, longitude: 80.6337 },
              { name: 'Nuwara Eliya', latitude: 6.9708, longitude: 80.7829 },
            ],
            activity: 'sightseeing',
            when: 'this_weekend',
            unit: 'celsius',
          },
        },
      },
    },
  },
  responses: {
    200: {
      ...success,
      content: {
        'application/json': {
          schema: envelope,
          examples: {
            hillCountry: {
              summary:
                'Hill country sightseeing with abbreviated rows, day matrix and destination metrics',
              value: {
                success: true,
                data: {
                  activity: { id: 'sightseeing', label: 'Sightseeing', durationHours: 3 },
                  range: {
                    startDate: '2026-12-19',
                    endDate: '2026-12-20',
                    days: 2,
                    resolvedFrom: 'when',
                    when: 'this_weekend',
                    label: 'this weekend',
                  },
                  availableWindow: { from: '2026-12-19', to: '2026-12-25' },
                  ranking: [0, 1, 2],
                  leader: 0,
                  destinations: [
                    { index: 0, name: 'Ella', rank: 1, tripScore: 88 },
                    { index: 1, name: 'Kandy', rank: 2, tripScore: 70 },
                    { index: 2, name: 'Nuwara Eliya', rank: 3, tripScore: 62 },
                  ],
                  winner: {
                    index: 0,
                    name: 'Ella',
                    strength: 'clear',
                    margin: 18,
                    headline:
                      'Ella is the best choice for sightseeing this weekend (88/100). Kandy scores 70/100.',
                    confidence: 'high',
                  },
                  rows: [
                    {
                      id: 'rainChance',
                      label: 'Peak rain chance',
                      unit: '%',
                      kind: 'metric',
                      values: [{ destinationIndex: 0, value: 30, display: '30%', detail: null }],
                      bestIndexes: [0],
                    },
                  ],
                  dayMatrix: [
                    {
                      date: '2026-12-19',
                      weekday: 'Sat',
                      relativeLabel: 'today',
                      cells: [
                        {
                          destinationIndex: 0,
                          score: 88,
                          label: 'highly_suitable',
                          confidence: 'high',
                        },
                      ],
                      bestIndexes: [0],
                    },
                  ],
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
  },
});
