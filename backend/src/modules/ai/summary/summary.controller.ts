import type { ValidatedHandler } from '../../../middleware/validate.js';
import { summaryDevBody, summaryQuery } from './summary.schemas.js';
import { summaryService } from './summary.service.js';

export const summaryRequest = { query: summaryQuery };
export const summaryDevRequest = { body: summaryDevBody };

export const getSummary: ValidatedHandler<typeof summaryRequest> = async (_req, res) => {
  const { mode, ...query } = res.locals.validated.query;
  const { response, status } = await summaryService.getSummary({
    ...query,
    skipLlm: mode === 'template',
  });
  res.set('X-Cache', status).json({ success: true, data: response });
};

export const postDevSummary: ValidatedHandler<typeof summaryDevRequest> = async (_req, res) => {
  const { nowIso, includeFacts, ...input } = res.locals.validated.body;
  const { response, facts, status } = await summaryService.getSummary({
    ...input,
    now: nowIso ? new Date(nowIso) : undefined,
  });
  res
    .set('X-Cache', status)
    .json({ success: true, data: { ...response, ...(includeFacts ? { facts } : {}) } });
};
