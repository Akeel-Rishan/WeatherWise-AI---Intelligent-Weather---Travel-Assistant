import { z } from 'zod';
import type { ValidatedHandler } from '../../middleware/validate.js';
import { coordinatesSchema } from '../weather/weather.schemas.js';
import { getTripPlan, getTravelWindow } from './plan.service.js';
import { getTripOverview, tripOverviewService } from './overview/service.js';
import { tripBody } from './trip.schemas.js';

export const windowRequest = { query: coordinatesSchema };
export const planRequest = { body: tripBody };
export const devTripRequest = {
  body: tripBody.safeExtend({
    nowIso: z.iso.datetime({ offset: true }).optional(),
    includeFacts: z.boolean().optional(),
    skipLlm: z.boolean().optional(),
  }),
};
export const tripWindow: ValidatedHandler<typeof windowRequest> = async (_req, res) => {
  const { lat, lon } = res.locals.validated.query;
  res.json({ success: true, data: await getTravelWindow(lat, lon) });
};
export const tripPlan: ValidatedHandler<typeof planRequest> = async (_req, res) => {
  res.json({ success: true, data: await getTripPlan(res.locals.validated.body) });
};
export const tripOverview: ValidatedHandler<typeof planRequest> = async (_req, res) => {
  res.json({ success: true, data: await getTripOverview(res.locals.validated.body) });
};
export const inspectTripOverview: ValidatedHandler<typeof devTripRequest> = async (_req, res) => {
  const { nowIso, includeFacts, skipLlm, ...input } = res.locals.validated.body;
  const result = await tripOverviewService.inspect(
    { ...input, now: nowIso ? new Date(nowIso) : undefined },
    skipLlm,
  );
  res.json({
    success: true,
    data: {
      ...result.response,
      cache: result.cache,
      llmCalls: result.calls,
      ...(includeFacts ? { facts: result.facts, prompt: result.prompt } : {}),
    },
  });
};
