import {
  CircleHelp,
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudHail,
  CloudLightning,
  CloudMoon,
  CloudRain,
  CloudRainWind,
  CloudSnow,
  CloudSun,
  type LucideIcon,
  Moon,
  Snowflake,
  Sun,
} from 'lucide-react';

import type { WeatherCondition } from '@/types/weather';

export type WeatherIconKey =
  | 'clear-day'
  | 'clear-night'
  | 'partly-cloudy-day'
  | 'partly-cloudy-night'
  | 'cloudy'
  | 'fog'
  | 'drizzle'
  | 'rain'
  | 'heavy-rain'
  | 'freezing-rain'
  | 'sleet'
  | 'snow'
  | 'heavy-snow'
  | 'thunderstorm'
  | 'thunderstorm-hail'
  | 'unknown';

export const weatherIcons = {
  'clear-day': Sun,
  'clear-night': Moon,
  'partly-cloudy-day': CloudSun,
  'partly-cloudy-night': CloudMoon,
  cloudy: Cloud,
  fog: CloudFog,
  drizzle: CloudDrizzle,
  rain: CloudRain,
  'heavy-rain': CloudRainWind,
  'freezing-rain': CloudHail,
  sleet: CloudHail,
  snow: CloudSnow,
  'heavy-snow': Snowflake,
  thunderstorm: CloudLightning,
  'thunderstorm-hail': CloudLightning,
  unknown: CircleHelp,
} satisfies Record<WeatherIconKey, LucideIcon>;

export function getWeatherIconKey(key: string): WeatherIconKey {
  return Object.hasOwn(weatherIcons, key) ? (key as WeatherIconKey) : 'unknown';
}

export function getWeatherIcon(key: string): LucideIcon {
  return weatherIcons[getWeatherIconKey(key)];
}

const conditionThemes = {
  clear: '[--weather-tint:var(--weather-sunny)]',
  cloudy: '[--weather-tint:var(--weather-cloud)]',
  fog: '[--weather-tint:var(--content-muted)]',
  drizzle: '[--weather-tint:var(--weather-rain)]',
  rain: '[--weather-tint:var(--weather-rain)]',
  snow: '[--weather-tint:var(--weather-snow)]',
  thunderstorm: '[--weather-tint:var(--weather-storm)]',
} satisfies Record<WeatherCondition['category'], string>;

export function getConditionTheme(category: WeatherCondition['category'], isDay: boolean | null) {
  if (category === 'clear' && isDay === false) {
    return '[--weather-tint:color-mix(in_srgb,var(--weather-storm)_60%,var(--weather-rain))]';
  }
  return conditionThemes[category];
}
