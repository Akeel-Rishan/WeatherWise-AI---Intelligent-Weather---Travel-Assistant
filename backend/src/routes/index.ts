import { Router } from 'express';

import { swaggerRouter } from '../docs/swagger.routes.js';
import { healthRouter } from '../modules/health/health.routes.js';
import { locationsRouter } from '../modules/locations/locations.routes.js';
import { historicalRouter } from '../modules/weather/historical.routes.js';
import { weatherRouter } from '../modules/weather/weather.routes.js';

export const apiRouter = Router();

apiRouter.use(healthRouter);
apiRouter.use('/locations', locationsRouter);
apiRouter.use('/weather/historical', historicalRouter);
apiRouter.use('/weather', weatherRouter);
apiRouter.use(swaggerRouter);
