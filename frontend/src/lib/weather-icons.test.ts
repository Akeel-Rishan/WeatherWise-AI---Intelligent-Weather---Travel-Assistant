import { CircleHelp, CloudRainWind } from 'lucide-react';
import { expect, it } from 'vitest';

import { getConditionTheme, getWeatherIcon, weatherIcons } from './weather-icons';

it('maps each documented backend icon and provides a fallback for future or unknown keys', () => {
  const keys = [
    'clear-day',
    'clear-night',
    'partly-cloudy-day',
    'partly-cloudy-night',
    'cloudy',
    'fog',
    'drizzle',
    'rain',
    'heavy-rain',
    'freezing-rain',
    'sleet',
    'snow',
    'heavy-snow',
    'thunderstorm',
    'thunderstorm-hail',
    'unknown',
  ] as const;
  expect(Object.keys(weatherIcons)).toEqual(keys);
  for (const key of keys) expect(getWeatherIcon(key)).toBe(weatherIcons[key]);
  expect(getWeatherIcon('heavy-rain')).toBe(CloudRainWind);
  expect(getWeatherIcon('new-code')).toBe(CircleHelp);
  expect(getWeatherIcon('__proto__')).toBe(CircleHelp);
});

it('uses different token tints for clear day, clear night and storm', () => {
  expect(getConditionTheme('clear', true)).toContain('--weather-sunny');
  expect(getConditionTheme('clear', false)).toContain('color-mix');
  expect(getConditionTheme('thunderstorm', true)).toContain('--weather-storm');
});
