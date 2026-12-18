import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';

import { API_PREFIX } from '../../config/constants.js';
import { env } from '../../config/env.js';
import { commonErrors, jsonResponse, openApiRegistry } from '../../docs/openapi.js';
import { validate } from '../../middleware/validate.js';
import { AppError } from '../../utils/AppError.js';
import { reverse, search } from './locations.controller.js';
import {
  reverseResponse,
  reverseValidation,
  searchResponse,
  searchValidation,
} from './locations.schemas.js';

const cacheHeader = {
  'X-Cache': {
    description:
      'Fresh hit, upstream lookup, or stale search result served after an upstream error.',
    schema: { type: 'string' as const, enum: ['HIT', 'MISS', 'STALE'] },
  },
};
const searchOk = jsonResponse('Matching locations, possibly empty.', searchResponse);
const reverseOk = jsonResponse('Nearest locality or a coordinate-only result.', reverseResponse);

export const locationsRouter = Router();

locationsRouter.use(
  rateLimit({
    windowMs: 60_000,
    limit: env.LOCATION_RATE_LIMIT_MAX,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, _res, next) => {
      next(new AppError('RATE_LIMITED', 'Too many location requests. Try again later.'));
    },
  }),
);
locationsRouter.get('/search', validate(searchValidation), search);
locationsRouter.get('/reverse', validate(reverseValidation), reverse);

openApiRegistry.registerPath({
  method: 'get',
  path: `${API_PREFIX}/locations/search`,
  tags: ['Locations'],
  summary: 'Search for a city, postal code, landmark, or coordinates',
  description:
    'Submit a search or use autocomplete=true for Open-Meteo-only typeahead. Nominatim data is © OpenStreetMap contributors.',
  request: searchValidation,
  responses: {
    200: { ...searchOk, headers: { ...searchOk.headers, ...cacheHeader } },
    400: commonErrors[400],
    429: commonErrors[429],
    502: commonErrors[502],
    504: commonErrors[504],
  },
});

openApiRegistry.registerPath({
  method: 'get',
  path: `${API_PREFIX}/locations/reverse`,
  tags: ['Locations'],
  summary: 'Find the locality nearest to coordinates',
  description:
    'Rounds the input to four decimal places before requesting Nominatim. Data is © OpenStreetMap contributors.',
  request: reverseValidation,
  responses: {
    200: { ...reverseOk, headers: { ...reverseOk.headers, ...cacheHeader } },
    400: commonErrors[400],
    429: commonErrors[429],
  },
});
