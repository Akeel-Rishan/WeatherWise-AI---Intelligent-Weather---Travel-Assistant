import { z } from 'zod';

import { openApiRegistry, successEnvelope } from '../../docs/openapi.js';
import { latitudeMessage, longitudeMessage, normalizeLocationQuery } from './locations.parser.js';

const latitude = z.number().min(-90, latitudeMessage).max(90, latitudeMessage);
const longitude = z.number().min(-180, longitudeMessage).max(180, longitudeMessage);
const source = z.enum(['open-meteo', 'nominatim', 'coordinates']);
const letterCode = /^[A-Za-z]{2}$/;
const language = z.string().regex(letterCode).toLowerCase().default('en');
const nullableText = z.string().nullable();
const optionalText = z.string().nullish();
const optionalNumber = z.number().nullish();

export const locationSchema = openApiRegistry.register(
  'Location',
  z.object({
    id: z.string(),
    name: z.string(),
    admin1: nullableText,
    admin2: nullableText,
    country: nullableText,
    countryCode: z
      .string()
      .regex(/^[A-Z]{2}$/)
      .nullable(),
    latitude,
    longitude,
    timezone: nullableText,
    elevation: z.number().nullable(),
    population: z.number().nonnegative().nullable(),
    displayName: z.string(),
    source,
  }),
);

function nonemptyInput(value: unknown) {
  return typeof value === 'string' && value.trim() ? value : undefined;
}

export const searchValidation = {
  query: z.object({
    q: z
      .preprocess(
        (value) => (typeof value === 'string' ? normalizeLocationQuery(value) : value),
        z.string().min(2).max(100),
      )
      .openapi({ example: 'London' }),
    limit: z
      .preprocess(nonemptyInput, z.coerce.number().int().min(1).max(10))
      .optional()
      .default(5),
    language,
    autocomplete: z.enum(['true', 'false']).default('false').openapi({
      description: 'Use true for typeahead. This mode only uses Open-Meteo.',
    }),
  }),
};

export const reverseValidation = {
  query: z.object({
    lat: z
      .preprocess(
        nonemptyInput,
        z.coerce.number().min(-90, latitudeMessage).max(90, latitudeMessage),
      )
      .openapi({ example: 7.2906 }),
    lon: z
      .preprocess(
        nonemptyInput,
        z.coerce.number().min(-180, longitudeMessage).max(180, longitudeMessage),
      )
      .openapi({ example: 80.6337 }),
    language,
  }),
};

const london = {
  id: 'om:2643743',
  name: 'London',
  admin1: 'England',
  admin2: 'Greater London',
  country: 'United Kingdom',
  countryCode: 'GB',
  latitude: 51.50853,
  longitude: -0.12574,
  timezone: 'Europe/London',
  elevation: 25,
  population: 8961989,
  displayName: 'London, England, United Kingdom',
  source: 'open-meteo',
} satisfies z.infer<typeof locationSchema>;

export const searchDataSchema = openApiRegistry.register(
  'LocationSearch',
  z.object({
    query: z.string(),
    results: z.array(locationSchema),
    count: z.number().int().nonnegative(),
    source: z.enum(['open-meteo', 'nominatim', 'coordinates', 'none']),
    cached: z.boolean(),
    stale: z.boolean(),
  }),
);

export const searchResponse = successEnvelope(searchDataSchema).openapi({
  example: {
    success: true,
    data: {
      query: 'London',
      results: [
        london,
        {
          ...london,
          id: 'om:6058560',
          admin1: 'Ontario',
          admin2: 'Middlesex County',
          country: 'Canada',
          countryCode: 'CA',
          latitude: 42.98339,
          longitude: -81.23304,
          timezone: 'America/Toronto',
          elevation: 252,
          population: 422324,
          displayName: 'London, Ontario, Canada',
        },
      ],
      count: 2,
      source: 'open-meteo',
      cached: false,
      stale: false,
    },
  },
});

export const reverseDataSchema = openApiRegistry.register(
  'LocationReverse',
  z.object({ location: locationSchema, cached: z.boolean() }),
);

export const reverseResponse = successEnvelope(reverseDataSchema).openapi({
  example: {
    success: true,
    data: {
      location: {
        id: 'osm:node:2908772560',
        name: 'Kandy',
        admin1: 'Central Province',
        admin2: 'Kandy District',
        country: 'Sri Lanka',
        countryCode: 'LK',
        latitude: 7.2931208,
        longitude: 80.6350358,
        timezone: null,
        elevation: null,
        population: null,
        displayName: 'Kandy, Central Province, Sri Lanka',
        source: 'nominatim',
      },
      cached: false,
    },
  },
});

export const openMeteoResult = z.looseObject({
  id: z.number().int().positive(),
  name: z.string().trim().min(1),
  latitude,
  longitude,
  admin1: optionalText,
  admin2: optionalText,
  country: optionalText,
  country_code: optionalText,
  timezone: optionalText,
  elevation: optionalNumber,
  population: z.number().nonnegative().nullish(),
});

export const openMeteoPayload = z.looseObject({
  results: z.array(openMeteoResult).optional(),
  error: z.literal(false).optional(),
});

export const nominatimResult = z
  .looseObject({
    osm_type: optionalText,
    osm_id: z.union([z.string(), z.number()]).nullish(),
    lat: z.union([z.string(), z.number()]).nullish(),
    lon: z.union([z.string(), z.number()]).nullish(),
    name: optionalText,
    display_name: optionalText,
    address: z
      .looseObject({
        city: optionalText,
        town: optionalText,
        village: optionalText,
        suburb: optionalText,
        county: optionalText,
        state: optionalText,
        region: optionalText,
        state_district: optionalText,
        country: optionalText,
        country_code: optionalText,
        postcode: optionalText,
      })
      .nullish(),
  })
  .refine(
    (value) =>
      value.lat != null ||
      value.lon != null ||
      value.osm_id != null ||
      value.place_id != null ||
      value.display_name != null ||
      value.address != null,
  );

export const nominatimSearchPayload = z.array(nominatimResult);
export const nominatimReversePayload = z.union([
  z.looseObject({ error: z.string() }),
  nominatimResult.refine((value) => !Object.hasOwn(value, 'error')),
]);
