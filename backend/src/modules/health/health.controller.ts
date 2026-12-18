import type { RequestHandler } from 'express';

import { sendSuccess } from '../../utils/response.js';
import { getLiveness, getReadiness } from './health.service.js';

export const liveness: RequestHandler = (_req, res) => {
  res.set('Cache-Control', 'no-store');
  sendSuccess(res, getLiveness());
};

export const readiness: RequestHandler = async (_req, res) => {
  res.set('Cache-Control', 'no-store');
  sendSuccess(res, await getReadiness());
};
