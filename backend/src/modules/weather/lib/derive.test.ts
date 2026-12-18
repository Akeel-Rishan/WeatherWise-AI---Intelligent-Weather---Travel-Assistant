import { expect, it } from 'vitest';

import { degreesToCompass, getDaylightHours, getUvLevel } from './derive.js';

it.each([
  [0, 'N'],
  [11.24, 'N'],
  [11.25, 'NNE'],
  [348.74, 'NNW'],
  [348.75, 'N'],
  [360, 'N'],
])('maps %s° to %s', (degrees, compass) => expect(degreesToCompass(degrees)).toBe(compass));

it.each([
  [2.9, 'low'],
  [3, 'moderate'],
  [5.9, 'moderate'],
  [6, 'high'],
  [7.9, 'high'],
  [8, 'very-high'],
  [10.9, 'very-high'],
  [11, 'extreme'],
])('classifies UV index %s as %s', (uv, level) => {
  expect(getUvLevel(uv)?.level).toBe(level);
});

it('handles missing inputs and converts daylight seconds to decimal hours', () => {
  expect(degreesToCompass(null)).toBeNull();
  expect(getUvLevel(null)).toBeNull();
  expect(getDaylightHours(null)).toBeNull();
  expect(getDaylightHours(42_193.62)).toBe(11.7);
});
