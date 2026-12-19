import { expect, it } from 'vitest';

import {
  formatPercent,
  formatPrecipitation,
  formatPressure,
  formatTemp,
  formatVisibility,
  formatWeatherNumber,
  formatWind,
} from './format-weather';
import { formatRelativeTime } from './relative-time';

it('rounds only for display and omits negative zero', () => {
  expect(formatTemp(28.4, { unitSymbol: '°C' })).toBe('28°');
  expect(formatTemp(28.4, { unitSymbol: '°C', precision: 1 })).toBe('28.4°');
  expect(formatTemp(83.1, { unitSymbol: '°F', withUnit: true })).toBe('83°F');
  expect(formatTemp(-3.5, { unitSymbol: '°C', withUnit: true })).toBe('-4°C');
  expect(formatTemp(-0.3, { unitSymbol: '°C' })).toBe('0°');
  expect(formatWeatherNumber(-0.01, 1)).toBe('0.0');
  expect(formatWeatherNumber(5.45, 1)).toBe('5.5');
});

it('uses a single missing value marker and preserves the display units', () => {
  expect([
    formatTemp(null, { unitSymbol: '°F', withUnit: true }),
    formatWind(null, 'km/h'),
    formatVisibility(null),
    formatPercent(undefined),
    formatPrecipitation(null),
    formatPressure(null),
    formatWeatherNumber(NaN),
    formatWeatherNumber(Infinity),
  ]).toEqual(Array(8).fill('—'));
  expect(formatPercent(78)).toBe('78%');
  expect(formatWind(21.2, 'km/h')).toBe('21.2 km/h');
  expect(formatPressure(1009.1)).toBe('1009 hPa');
  expect(formatVisibility(0.65)).toBe('0.7 km');
  expect(formatPrecipitation(0)).toBe('0.0 mm');
});

it('uses relative UTC time and tolerates a clock ahead of the viewer', () => {
  const fetchedAt = '2026-12-19T05:00:00Z';
  expect(formatRelativeTime(fetchedAt, new Date('2026-12-19T04:59:00Z'))).toBe('just now');
  expect(formatRelativeTime(fetchedAt, new Date('2026-12-19T05:03:59Z'))).toBe('3 min ago');
  expect(formatRelativeTime(fetchedAt, new Date('2026-12-19T07:15:00Z'))).toBe('2 h ago');
  expect(formatRelativeTime('invalid', Date.now())).toBe('—');
});
