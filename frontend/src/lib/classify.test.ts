import { expect, it } from 'vitest';

import {
  classifyCloudCover,
  classifyHumidity,
  classifyPressure,
  classifyVisibility,
  classifyWind,
  describeFeelsLike,
} from './classify';

it('uses consistent captions at each band boundary and leaves missing measurements unclassified', () => {
  expect([29, 30, 60, 61, 80, 81, null].map(classifyHumidity)).toEqual([
    'Dry',
    'Comfortable',
    'Comfortable',
    'Humid',
    'Humid',
    'Very humid',
    null,
  ]);
  expect([10, 11, 30, 31, 70, 71, 90, 91, null].map(classifyCloudCover)).toEqual([
    'Clear',
    'Mostly clear',
    'Mostly clear',
    'Partly cloudy',
    'Partly cloudy',
    'Mostly cloudy',
    'Mostly cloudy',
    'Overcast',
    null,
  ]);
  expect([1008, 1009, 1022, 1023, null].map(classifyPressure)).toEqual([
    'Low',
    'Normal',
    'Normal',
    'High',
    null,
  ]);
  expect([1.9, 2, 10, 10.1, null].map(classifyVisibility)).toEqual([
    'Poor',
    'Moderate',
    'Moderate',
    'Good',
    null,
  ]);
  expect([0.9, 1, 19.9, 20, 38.9, 39, 61.9, 62, null].map(classifyWind)).toEqual([
    'Calm',
    'Light breeze',
    'Light breeze',
    'Moderate breeze',
    'Moderate breeze',
    'Strong breeze',
    'Strong breeze',
    'Gale+',
    null,
  ]);
});

it('uses a one-degree dead zone in the active temperature unit', () => {
  expect(describeFeelsLike(28, 29, '°C')).toBe('Similar to actual');
  expect(describeFeelsLike(28, 31, '°C')).toBe('Warmer than actual by 3°C');
  expect(describeFeelsLike(83, 79, '°F')).toBe('Cooler than actual by 4°F');
  expect(describeFeelsLike(null, 0, '°C')).toBeNull();
});
