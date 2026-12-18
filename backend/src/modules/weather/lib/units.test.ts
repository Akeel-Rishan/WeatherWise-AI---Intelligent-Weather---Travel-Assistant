import { expect, it } from 'vitest';

import {
  celsiusToFahrenheit,
  convertTemperature,
  metersToKilometers,
  roundOne,
  roundPercentage,
  roundWhole,
  unitsFor,
} from './units.js';

it.each([
  [28, 82.4],
  [0, 32],
  [-40, -40],
])('converts %s°C to %s°F', (celsius, fahrenheit) => {
  expect(celsiusToFahrenheit(celsius)).toBe(fahrenheit);
});

it('applies consistent numerical rounding and propagates absent values', () => {
  expect(convertTemperature(null, 'fahrenheit')).toBeNull();
  expect(convertTemperature(28.24, 'celsius')).toBe(28.2);
  expect(roundOne(-2.25)).toBe(-2.3);
  expect(roundOne(0)).toBe(0);
  expect(roundWhole(1011.9)).toBe(1012);
  expect(roundPercentage(97.7)).toBe(98);
  expect(roundPercentage(103)).toBe(100);
  expect(roundPercentage(-2)).toBe(0);
  expect(metersToKilometers(15780)).toBe(15.8);
  expect(metersToKilometers(undefined)).toBeNull();
  expect(unitsFor('fahrenheit')).toEqual({
    temperature: '°F',
    wind: 'km/h',
    precipitation: 'mm',
    pressure: 'hPa',
    visibility: 'km',
  });
});
