import type { Response } from 'express';

import type { ValidatedHandler } from '../../middleware/validate.js';
import { sendSuccess } from '../../utils/response.js';
import type {
  currentValidation,
  dailyValidation,
  hourlyValidation,
  overviewValidation,
} from './weather.schemas.js';
import { getCurrent, getDaily, getHourly, getOverview } from './weather.service.js';
import type { WeatherMeta } from './weather.types.js';

export function sendWeather<T extends { meta: Pick<WeatherMeta, 'cached' | 'stale'> }>(
  res: Response,
  data: T,
) {
  const { cached, stale } = data.meta;
  res.set('X-Cache', stale ? 'STALE' : cached ? 'HIT' : 'MISS');
  return sendSuccess(res, data);
}

export const overview: ValidatedHandler<typeof overviewValidation> = async (_req, res) => {
  sendWeather(res, await getOverview(res.locals.validated.query));
};

export const current: ValidatedHandler<typeof currentValidation> = async (_req, res) => {
  sendWeather(res, await getCurrent(res.locals.validated.query));
};

export const hourly: ValidatedHandler<typeof hourlyValidation> = async (_req, res) => {
  sendWeather(res, await getHourly(res.locals.validated.query));
};

export const daily: ValidatedHandler<typeof dailyValidation> = async (_req, res) => {
  sendWeather(res, await getDaily(res.locals.validated.query));
};
