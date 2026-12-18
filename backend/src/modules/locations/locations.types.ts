import type { z } from 'zod';

import type {
  locationSchema,
  nominatimResult,
  openMeteoResult,
  reverseDataSchema,
  searchDataSchema,
} from './locations.schemas.js';

export type Location = z.infer<typeof locationSchema>;
export type LocationSearch = z.infer<typeof searchDataSchema>;
export type LocationReverse = z.infer<typeof reverseDataSchema>;
export type LocationMatches = Pick<LocationSearch, 'results' | 'source'>;
export type OpenMeteoResult = z.infer<typeof openMeteoResult>;
export type NominatimResult = z.infer<typeof nominatimResult>;
export type SearchInput = {
  query: string;
  limit: number;
  language: string;
  autocomplete?: boolean;
};
export type ReverseInput = { lat: number; lon: number; language: string };
