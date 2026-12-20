import { Router } from 'express';

import { swaggerRouter } from '../docs/swagger.routes.js';
import { createActivityRouter } from '../modules/activities/plan.routes.js';
import { createAiRouter } from '../modules/ai/ai.routes.js';
import { createCompareRouter } from '../modules/destinations/compare.routes.js';
import { createTravelRouter } from '../modules/travel/plan.routes.js';
import { createExportRouter } from '../modules/export/export.routes.js';
import { healthRouter } from '../modules/health/health.routes.js';
import { createHistoryRouter } from '../modules/history/history.routes.js';
import { locationsRouter } from '../modules/locations/locations.routes.js';
import { historicalRouter } from '../modules/weather/historical.routes.js';
import { weatherRouter } from '../modules/weather/weather.routes.js';

export function createApiRouter() {
  const router = Router();
  router.use(healthRouter);
  router.use('/ai', createAiRouter());
  router.use('/activities', createActivityRouter());
  router.use('/destinations', createCompareRouter());
  router.use('/travel', createTravelRouter());
  // Put literal export paths before the history router matches /:id.
  router.use(createExportRouter());
  router.use('/history', createHistoryRouter());
  router.use('/locations', locationsRouter);
  router.use('/weather/historical', historicalRouter);
  router.use('/weather', weatherRouter);
  router.use(swaggerRouter);
  return router;
}
