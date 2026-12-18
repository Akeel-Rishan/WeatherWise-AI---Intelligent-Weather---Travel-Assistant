import type { ValidatedHandler } from '../../middleware/validate.js';
import { sendSuccess } from '../../utils/response.js';
import type { reverseValidation, searchValidation } from './locations.schemas.js';
import { reverseGeocode, searchLocations } from './locations.service.js';

export const search: ValidatedHandler<typeof searchValidation> = async (_req, res) => {
  const { q, limit, language, autocomplete } = res.locals.validated.query;
  const { data, cacheStatus } = await searchLocations({
    query: q,
    limit,
    language,
    autocomplete: autocomplete === 'true',
  });
  res.set({ 'X-Cache': cacheStatus, 'Cache-Control': 'no-store' });
  sendSuccess(res, data);
};

export const reverse: ValidatedHandler<typeof reverseValidation> = async (_req, res) => {
  const { data, cacheStatus } = await reverseGeocode(res.locals.validated.query);
  res.set({ 'X-Cache': cacheStatus, 'Cache-Control': 'no-store' });
  sendSuccess(res, data);
};
