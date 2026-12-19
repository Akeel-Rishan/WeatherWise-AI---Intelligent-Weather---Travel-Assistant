import type { ValidatedHandler } from '../../middleware/validate.js';
import type { historicalValidation } from './historical.schemas.js';
import { getHistorical } from './historical.service.js';
import { sendWeather } from './weather.controller.js';

export const historical: ValidatedHandler<typeof historicalValidation> = async (_req, res) => {
  sendWeather(res, await getHistorical(res.locals.validated.query));
};
