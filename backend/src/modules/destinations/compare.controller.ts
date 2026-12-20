import type { ValidatedHandler } from '../../middleware/validate.js';
import { compareBody } from './compare.schemas.js';
import { compareDestinations } from './compare.service.js';

export const compareRequest = { body: compareBody };
export const postComparison: ValidatedHandler<typeof compareRequest> = async (_req, res) => {
  const data = await compareDestinations(res.locals.validated.body);
  res.json({ success: true, data });
};
