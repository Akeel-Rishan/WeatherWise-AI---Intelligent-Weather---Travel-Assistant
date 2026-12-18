import { Router } from 'express';

import { API_PREFIX } from '../../config/constants.js';
import { commonErrors, jsonResponse, openApiRegistry } from '../../docs/openapi.js';
import { validate } from '../../middleware/validate.js';
import { liveness, readiness } from './health.controller.js';
import {
  healthRequest,
  healthValidation,
  livenessResponse,
  readinessResponse,
} from './health.schemas.js';

const livenessPath = '/health';
const readinessPath = '/health/ready';

export const healthRouter = Router();

healthRouter.get(livenessPath, validate(healthValidation), liveness);
healthRouter.get(readinessPath, validate(healthValidation), readiness);

openApiRegistry.registerPath({
  method: 'get',
  path: `${API_PREFIX}${livenessPath}`,
  tags: ['Health'],
  summary: 'Check API liveness',
  description: 'Returns the API uptime without querying PostgreSQL.',
  request: healthRequest,
  responses: {
    200: jsonResponse('The API is running.', livenessResponse),
    400: commonErrors[400],
    429: commonErrors[429],
    500: commonErrors[500],
  },
});

openApiRegistry.registerPath({
  method: 'get',
  path: `${API_PREFIX}${readinessPath}`,
  tags: ['Health'],
  summary: 'Check API readiness',
  description: 'Checks PostgreSQL and returns database: down in the error details on failure.',
  request: healthRequest,
  responses: {
    200: jsonResponse('The API and database are ready.', readinessResponse),
    400: commonErrors[400],
    429: commonErrors[429],
    500: commonErrors[500],
    503: commonErrors[503],
  },
});
