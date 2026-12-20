import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { env } from '../../config/env.js';
import {
  openApiRegistry,
  jsonResponse,
  successEnvelope,
  commonErrors,
} from '../../docs/openapi.js';
import { validate } from '../../middleware/validate.js';
import { AppError } from '../../utils/AppError.js';
import {
  windowRequest,
  planRequest,
  devTripRequest,
  tripWindow,
  tripPlan,
  tripOverview,
  inspectTripOverview,
} from './plan.controller.js';
import { tripBody, tripResponse, tripOverviewResponse, windowResponse } from './trip.schemas.js';

function guards(limit: number) {
  const router = Router();
  router.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  router.use(
    rateLimit({
      windowMs: 60_000,
      limit,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      handler: (_req, _res, next) =>
        next(new AppError('RATE_LIMITED', 'Too many travel planner requests. Try again later.')),
    }),
  );
  return router;
}
export function createTravelRouter(limit = env.TRIP_RATE_LIMIT_MAX) {
  const router = guards(limit);
  router.get('/window', validate(windowRequest), tripWindow);
  router.post('/plan', validate(planRequest), tripPlan);
  router.post('/plan/overview', validate(planRequest), tripOverview);
  return router;
}
export function createTravelDevRouter() {
  const router = Router();
  const guarded = guards(env.TRIP_RATE_LIMIT_MAX);
  guarded.post('/', validate(devTripRequest), inspectTripOverview);
  router.use('/dev/trip-overview', guarded);
  return router;
}
const errors = {
  400: commonErrors[400],
  429: commonErrors[429],
  502: commonErrors[502],
  504: commonErrors[504],
};
openApiRegistry.registerPath({
  method: 'get',
  path: '/api/travel/window',
  tags: ['Travel'],
  summary: 'Read local forecast dates',
  request: windowRequest,
  responses: {
    200: jsonResponse('Local travel window', successEnvelope(windowResponse)),
    ...errors,
  },
});
const example = {
  destination: { name: 'Ella', latitude: 6.8667, longitude: 81.0466 },
  tripType: 'hiking_trip',
  when: 'next_3_days',
  activities: ['hiking', 'photography'],
};
const request = {
  body: { required: true, content: { 'application/json': { schema: tripBody, example } } },
};
const sampleResponse = jsonResponse(
  'Day-by-day plan, packing and weather advice. The example is abridged.',
  successEnvelope(tripResponse),
);
openApiRegistry.registerPath({
  method: 'post',
  path: '/api/travel/plan',
  tags: ['Travel'],
  summary: 'Compute a deterministic day plan and packing checklist',
  request,
  responses: {
    200: {
      ...sampleResponse,
      content: {
        'application/json': {
          ...sampleResponse.content['application/json'],
          example: {
            success: true,
            data: {
              destination: example.destination,
              trip: {
                startDate: '2026-12-21',
                endDate: '2026-12-23',
                days: 3,
                label: 'Mon 21 Dec – Wed 23 Dec',
              },
              days: [
                {
                  day: 1,
                  date: '2026-12-21',
                  weekday: 'Mon',
                  slots: {
                    morning: { mode: 'outdoor' },
                    afternoon: { mode: 'indoor' },
                    evening: { mode: 'indoor' },
                  },
                },
              ],
              packing: {
                groups: [
                  {
                    category: 'rain_protection',
                    items: [{ id: 'umbrella', label: 'Compact umbrella', priority: 'essential' }],
                  },
                ],
              },
            },
          },
        },
      },
    },
    ...errors,
  },
});
openApiRegistry.registerPath({
  method: 'post',
  path: '/api/travel/plan/overview',
  tags: ['Travel'],
  summary: 'Narrate an existing trip plan with a template fallback',
  request,
  responses: {
    200: jsonResponse('Trip overview and grounding status', successEnvelope(tripOverviewResponse)),
    ...errors,
  },
});
