import { Router } from 'express';

import { sendSuccess } from '../utils/response';

export const healthRouter = Router();

healthRouter.get('/health', (_req, res) => {
  res.set('Cache-Control', 'no-store');
  sendSuccess(res, {
    status: 'ok',
    service: 'weatherwise-api',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});
