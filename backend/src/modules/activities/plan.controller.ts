import type { RequestHandler } from 'express';
import type { ValidatedHandler } from '../../middleware/validate.js';
import { listActivities } from './catalog.js';
import { planQuery } from './plan.schemas.js';
import { getActivityPlan } from './plan.service.js';

export const planRequest = { query: planQuery };
export const getCatalog: RequestHandler = (_req, res) => {
  res.set('Cache-Control', 'public, max-age=3600').json({ success: true, data: listActivities() });
};
export const getPlan: ValidatedHandler<typeof planRequest> = async (_req, res) => {
  res.set('Cache-Control', 'no-store');
  const plan = await getActivityPlan(res.locals.validated.query);
  res.json({ success: true, data: plan });
};
