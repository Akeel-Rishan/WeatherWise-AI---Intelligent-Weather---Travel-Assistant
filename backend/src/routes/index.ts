import { Router } from 'express';

import { swaggerRouter } from '../docs/swagger.routes.js';
import { healthRouter } from '../modules/health/health.routes.js';

export const apiRouter = Router();

apiRouter.use(healthRouter);
apiRouter.use(swaggerRouter);
