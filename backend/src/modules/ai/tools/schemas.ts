import { z } from 'zod';
import { cleanText } from '../lib/sanitize.js';
import { forecastGrammar, historicalGrammar } from '../lib/when-parser.js';

export function textField(max: number, description: string) {
  return z
    .string()
    .min(1)
    .max(max)
    .transform(cleanText)
    .refine(Boolean, 'Provide nonempty text')
    .describe(description);
}
const query = textField(
  100,
  'A place name, postal code, landmark, or here for the user-selected location.',
);
const latitude = z.number().min(-90).max(90).describe('Latitude in decimal degrees.');
const longitude = z.number().min(-180).max(180).describe('Longitude in decimal degrees.');
export const locationRef = z
  .strictObject({
    query: query.optional(),
    latitude: latitude.optional(),
    longitude: longitude.optional(),
    name: textField(100, 'Optional display name for a coordinate pair.').optional(),
  })
  .refine(
    ({ query, latitude, longitude, name }) =>
      query !== undefined
        ? latitude === undefined && longitude === undefined && name === undefined
        : latitude !== undefined && longitude !== undefined,
    'Provide either query or both latitude and longitude. Use name only with coordinates.',
  )
  .describe('Use either query or a coordinate pair. Never guess coordinates.');

const location = locationRef;
const forecastWhen = textField(64, 'A forecast period. Accepted values: ' + forecastGrammar + '.');
const historicalWhen = textField(
  64,
  'A completed historical period. Accepted values: ' + historicalGrammar + '.',
);
const fromHour = z
  .number()
  .int()
  .min(0)
  .max(23)
  .describe('First local hour to include, from 0 to 23.');
const toHour = z
  .number()
  .int()
  .min(0)
  .max(23)
  .describe('Last local hour to include, from 0 to 23.');
export const toolSchemas = {
  resolveLocation: z.strictObject({
    query,
    limit: z
      .number()
      .int()
      .min(1)
      .max(5)
      .describe('Maximum candidate count, from one to five.')
      .default(5),
  }),
  getCurrentWeather: z.strictObject({ location }),
  getWeatherForecast: z.strictObject({ location, when: forecastWhen.default('next_5_days') }),
  getHourlyForecast: z
    .strictObject({
      location,
      when: forecastWhen.default('today'),
      fromHour: fromHour.optional(),
      toHour: toHour.optional(),
    })
    .refine(
      (args) =>
        args.fromHour === undefined || args.toHour === undefined || args.fromHour <= args.toHour,
      { path: ['toHour'], message: 'toHour must be at or after fromHour' },
    ),
  getHistoricalWeather: z.strictObject({ location, when: historicalWhen }),
  getSavedWeather: z
    .strictObject({
      id: z.uuid().describe('Use a record ID already given to you.').optional(),
      query: textField(100, 'Search saved records by text.').optional(),
      limit: z
        .number()
        .int()
        .min(1)
        .max(10)
        .describe('Maximum number of saved records to return.')
        .default(5),
    })
    .refine(({ id, query }) => !id || !query, 'Provide either id or query.'),
};
export type LocationRef = z.output<typeof locationRef>;
