import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';

import { API_PREFIX } from '../../config/constants.js';
import { env } from '../../config/env.js';
import { commonErrors, jsonResponse, openApiRegistry } from '../../docs/openapi.js';
import { validate } from '../../middleware/validate.js';
import { AppError } from '../../utils/AppError.js';
import { current, daily, hourly, overview } from './weather.controller.js';
import { colomboExample } from './weather.examples.js';
import {
  currentResponse,
  currentValidation,
  dailyResponse,
  dailyValidation,
  hourlyResponse,
  hourlyValidation,
  overviewResponse,
  overviewValidation,
} from './weather.schemas.js';

export const weatherRouter = Router();
weatherRouter.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
weatherRouter.use(
  rateLimit({
    windowMs: 60_000,
    limit: env.WEATHER_RATE_LIMIT_MAX,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, _res, next) => {
      next(new AppError('RATE_LIMITED', 'Too many weather requests. Try again later.'));
    },
  }),
);

weatherRouter.get('/overview', validate(overviewValidation), overview);
weatherRouter.get('/current', validate(currentValidation), current);
weatherRouter.get('/hourly', validate(hourlyValidation), hourly);
weatherRouter.get('/forecast', validate(dailyValidation), daily);

const { location, meta } = colomboExample;
const operations = [
  {
    path: '/overview',
    summary: 'Get current, hourly and daily weather in one request',
    request: overviewValidation,
    response: overviewResponse.openapi({ example: { success: true, data: colomboExample } }),
  },
  {
    path: '/current',
    summary: 'Get current weather conditions',
    request: currentValidation,
    response: currentResponse.openapi({
      example: { success: true, data: { location, meta, current: colomboExample.current } },
    }),
  },
  {
    path: '/hourly',
    summary: 'Get upcoming hours or the available hours on a local date',
    request: hourlyValidation,
    response: hourlyResponse.openapi({
      example: {
        success: true,
        data: { location, meta, date: null, hourly: colomboExample.hourly },
      },
    }),
  },
  {
    path: '/forecast',
    summary: 'Get the five-day forecast with an optional day count',
    request: dailyValidation,
    response: dailyResponse.openapi({
      example: { success: true, data: { location, meta, daily: colomboExample.daily } },
    }),
  },
];

for (const { path, summary, request, response } of operations) {
  const success = jsonResponse('Normalized Open-Meteo forecast data.', response);
  openApiRegistry.registerPath({
    method: 'get',
    path: `${API_PREFIX}/weather${path}`,
    tags: ['Weather'],
    summary,
    request,
    responses: {
      200: {
        ...success,
        headers: {
          ...success.headers,
          'X-Cache': {
            description:
              'Fresh cache hit, upstream fetch, or stale data served after a provider failure.',
            schema: { type: 'string', enum: ['HIT', 'MISS', 'STALE'] },
          },
          'Cache-Control': { schema: { type: 'string', enum: ['no-store'] } },
        },
      },
      400: commonErrors[400],
      429: commonErrors[429],
      502: commonErrors[502],
      504: commonErrors[504],
    },
  });
}
