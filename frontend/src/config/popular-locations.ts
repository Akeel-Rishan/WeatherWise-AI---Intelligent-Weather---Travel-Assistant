import type { Location } from '@/types/location';

type Preset = [slug: string, name: string, admin1: string, latitude: number, longitude: number];
const sriLanka: Preset[] = [
  ['colombo', 'Colombo', 'Western Province', 6.9271, 79.8612],
  ['kandy', 'Kandy', 'Central Province', 7.2906, 80.6337],
  ['galle', 'Galle', 'Southern Province', 6.0535, 80.221],
  ['ella', 'Ella', 'Uva Province', 6.8667, 81.0466],
  ['nuwara-eliya', 'Nuwara Eliya', 'Central Province', 6.9497, 80.7891],
  ['sigiriya', 'Sigiriya', 'Central Province', 7.957, 80.7603],
];

function preset(
  [slug, name, admin1, latitude, longitude]: Preset,
  country: string,
  countryCode: string,
  timezone: string,
): Location {
  return {
    id: `preset:${slug}`,
    name,
    admin1,
    admin2: null,
    country,
    countryCode,
    latitude,
    longitude,
    timezone,
    elevation: null,
    population: null,
    displayName: `${name}, ${admin1}, ${country}`,
    source: 'coordinates', // A local preset with known coordinates.
  };
}

export const popularLocations = [
  ...sriLanka.map((entry) => preset(entry, 'Sri Lanka', 'LK', 'Asia/Colombo')),
  preset(
    ['london', 'London', 'England', 51.5074, -0.1278],
    'United Kingdom',
    'GB',
    'Europe/London',
  ),
  preset(
    ['new-york', 'New York', 'New York', 40.7128, -74.006],
    'United States',
    'US',
    'America/New_York',
  ),
];
