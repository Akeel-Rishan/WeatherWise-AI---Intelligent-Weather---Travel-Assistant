import type { WeatherCondition } from '../weather.types.js';

export const WMO_CODES = [
  0, 1, 2, 3, 45, 48, 51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 71, 73, 75, 77, 80, 81, 82, 85, 86,
  95, 96, 99,
] as const;

type Rule = [
  label: string,
  description: string,
  category: WeatherCondition['category'],
  icon: string,
  isPrecipitation: boolean,
  severity: WeatherCondition['severity'],
  nightIcon?: string,
];

const definitions: Record<(typeof WMO_CODES)[number], Rule> = {
  0: ['Clear', 'The sky is clear.', 'clear', 'clear-day', false, 0, 'clear-night'],
  1: [
    'Mainly clear',
    'A few clouds are present.',
    'clear',
    'partly-cloudy-day',
    false,
    0,
    'partly-cloudy-night',
  ],
  2: [
    'Partly cloudy',
    'Clouds cover part of the sky.',
    'cloudy',
    'partly-cloudy-day',
    false,
    0,
    'partly-cloudy-night',
  ],
  3: ['Overcast', 'Clouds cover most or all of the sky.', 'cloudy', 'cloudy', false, 0],
  45: ['Fog', 'Fog reduces visibility.', 'fog', 'fog', false, 1],
  48: ['Rime fog', 'Freezing fog deposits rime ice.', 'fog', 'fog', false, 1],
  51: ['Light drizzle', 'Light drizzle is falling.', 'drizzle', 'drizzle', true, 1],
  53: ['Moderate drizzle', 'Moderate drizzle is falling.', 'drizzle', 'drizzle', true, 1],
  55: ['Dense drizzle', 'Dense drizzle is falling.', 'drizzle', 'drizzle', true, 2],
  56: [
    'Light freezing drizzle',
    'Light drizzle freezes on contact.',
    'drizzle',
    'freezing-rain',
    true,
    2,
  ],
  57: [
    'Dense freezing drizzle',
    'Dense drizzle freezes on contact.',
    'drizzle',
    'freezing-rain',
    true,
    2,
  ],
  61: ['Light rain', 'Light rain is falling.', 'rain', 'rain', true, 1],
  63: ['Moderate rain', 'Moderate rain is falling.', 'rain', 'rain', true, 1],
  65: ['Heavy rain', 'Heavy rain is falling.', 'rain', 'heavy-rain', true, 2],
  66: ['Light freezing rain', 'Light rain freezes on contact.', 'rain', 'freezing-rain', true, 2],
  67: ['Heavy freezing rain', 'Heavy rain freezes on contact.', 'rain', 'freezing-rain', true, 3],
  71: ['Light snowfall', 'Light snow is falling.', 'snow', 'snow', true, 1],
  73: ['Moderate snowfall', 'Moderate snow is falling.', 'snow', 'snow', true, 1],
  75: ['Heavy snowfall', 'Heavy snow is falling.', 'snow', 'heavy-snow', true, 2],
  77: ['Snow grains', 'Small grains of snow are falling.', 'snow', 'snow', true, 1],
  80: ['Light rain showers', 'Light rain is falling in showers.', 'rain', 'rain', true, 1],
  81: ['Moderate rain showers', 'Moderate rain is falling in showers.', 'rain', 'rain', true, 1],
  82: [
    'Violent rain showers',
    'Intense rain is falling in showers.',
    'rain',
    'heavy-rain',
    true,
    3,
  ],
  85: ['Light snow showers', 'Light snow is falling in showers.', 'snow', 'snow', true, 1],
  86: ['Heavy snow showers', 'Heavy snow is falling in showers.', 'snow', 'heavy-snow', true, 2],
  95: [
    'Thunderstorm',
    'Thunder and lightning are present.',
    'thunderstorm',
    'thunderstorm',
    true,
    2,
  ],
  96: [
    'Thunderstorm with slight hail',
    'A thunderstorm is producing slight hail.',
    'thunderstorm',
    'thunderstorm-hail',
    true,
    3,
  ],
  99: [
    'Thunderstorm with heavy hail',
    'A thunderstorm is producing heavy hail.',
    'thunderstorm',
    'thunderstorm-hail',
    true,
    3,
  ],
};

const rules: Partial<Record<number, Rule>> = definitions;
const unknown: Rule = [
  'Unknown',
  'Weather conditions are unavailable.',
  'cloudy',
  'unknown',
  false,
  0,
];

export function getWeatherCondition(code: number | null, isDay: boolean): WeatherCondition {
  const [label, description, category, icon, isPrecipitation, severity, nightIcon] =
    (code === null ? undefined : rules[code]) ?? unknown;
  return {
    code: Number.isFinite(code) ? code : null,
    label,
    description,
    category,
    icon: isDay ? icon : (nightIcon ?? icon),
    isPrecipitation,
    severity,
  };
}
