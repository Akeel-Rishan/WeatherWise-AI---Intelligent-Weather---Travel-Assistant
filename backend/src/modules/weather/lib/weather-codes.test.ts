import { expect, it } from 'vitest';

import { getWeatherCondition, WMO_CODES } from './weather-codes.js';

it.each(WMO_CODES)('maps WMO code %s to a complete, stable condition', (code) => {
  const condition = getWeatherCondition(code, true);
  expect(condition).toMatchObject({
    code,
    label: expect.any(String),
    description: expect.any(String),
    category: expect.any(String),
    icon: expect.stringMatching(/^[a-z-]+$/),
    isPrecipitation: expect.any(Boolean),
  });
  expect(condition.label).not.toBe('Unknown');
  expect([0, 1, 2, 3]).toContain(condition.severity);
});

it.each([
  [0, 'clear-day', 'clear-night'],
  [1, 'partly-cloudy-day', 'partly-cloudy-night'],
  [2, 'partly-cloudy-day', 'partly-cloudy-night'],
  [3, 'cloudy', 'cloudy'],
  [95, 'thunderstorm', 'thunderstorm'],
] as const)('uses the right day and night icons for %s', (code, day, night) => {
  expect(getWeatherCondition(code, true).icon).toBe(day);
  expect(getWeatherCondition(code, false).icon).toBe(night);
});

it.each([null, 999])('returns a safe unknown condition for %s', (code) => {
  expect(getWeatherCondition(code, false)).toEqual({
    code,
    label: 'Unknown',
    description: 'Weather conditions are unavailable.',
    category: 'cloudy',
    icon: 'unknown',
    isPrecipitation: false,
    severity: 0,
  });
});
