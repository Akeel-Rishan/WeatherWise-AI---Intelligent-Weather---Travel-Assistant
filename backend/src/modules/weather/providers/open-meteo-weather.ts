import { z } from 'zod';

import { fetchJson } from '../../../lib/http-client.js';
import { AppError } from '../../../utils/AppError.js';
import { logger } from '../../../utils/logger.js';
import { isLocalIso } from '../lib/time.js';

export const localMinute = z.string().refine(isLocalIso);
export const numberValue = z.number().nullish();
export const numberSeries = z.array(z.number().nullable()).nullish();

function isTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat('en', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export const openMeteoLocation = {
  error: z.literal(false).optional(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  elevation: numberValue,
  timezone: z.string().refine(isTimeZone),
  timezone_abbreviation: z.string().nullish(),
  utc_offset_seconds: z.number().int().min(-86_400).max(86_400),
};

export function variables(schema: z.ZodObject): string {
  return Object.keys(schema.shape)
    .filter((field) => field !== 'time')
    .join(',');
}

const providerError = z.looseObject({ error: z.literal(true), reason: z.string().optional() });

function safeReason(reason: string | undefined): string {
  return (reason ?? 'No reason supplied')
    .replace(/https?:\/\/\S+/gi, '[url]')
    .replace(
      /\b(?:password|authorization|api[_-]?key|token)\s*[:=]\s*(?:"[^"]*"|'[^']*'|(?:Bearer\s+)?\S+)/gi,
      '[redacted]',
    )
    .replace(/[+-]?\d+(?:\.\d+)?/g, '[number]')
    .replace(/[\p{Cc}\p{Cf}]/gu, ' ')
    .slice(0, 240);
}

export async function requestOpenMeteo<T extends { error?: false }>(
  endpoint: string,
  lat: number,
  lon: number,
  parameters: Record<string, string>,
  schema: z.ZodType<T>,
  source: 'forecast' | 'archive' | 'recent',
): Promise<T> {
  const url = new URL(endpoint);
  const query = {
    latitude: lat.toFixed(2),
    longitude: lon.toFixed(2),
    timezone: 'auto',
    temperature_unit: 'celsius',
    wind_speed_unit: 'kmh',
    precipitation_unit: 'mm',
    ...parameters,
  };
  for (const [key, value] of Object.entries(query)) url.searchParams.set(key, value);

  const payload = await fetchJson(url, {
    schema: z.union([providerError, schema]),
    acceptedStatuses: [400],
    onAttempt: () => logger.debug({ provider: 'open-meteo', source }, 'Weather upstream attempt'),
  });
  if (payload.error === true) {
    logger.warn(
      { provider: 'open-meteo', reason: safeReason(payload.reason) },
      source === 'forecast'
        ? 'Forecast provider rejected the request'
        : 'Historical weather provider rejected the request',
    );
    throw AppError.upstream();
  }
  return payload;
}
