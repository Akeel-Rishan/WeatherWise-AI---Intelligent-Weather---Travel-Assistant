import { expect, it } from 'vitest';

import { formatDuration, getSunProgress } from './sun';

const rise = '2026-12-19T06:00';
const set = '2026-12-19T18:00';

it.each([
  [
    '2026-12-19T05:00',
    { phase: 'before-sunrise', progress: 0, minutesToSunrise: 60, minutesToSunset: null },
  ],
  [
    '2026-12-19T12:00',
    { phase: 'day', progress: 0.5, minutesToSunrise: null, minutesToSunset: 360 },
  ],
  [
    '2026-12-19T18:00',
    { phase: 'after-sunset', progress: 1, minutesToSunrise: null, minutesToSunset: null },
  ],
])('describes sun progress at %s inside the same local day', (now, expected) => {
  expect(getSunProgress(now, rise, set)).toEqual(expected);
});

it('handles polar dates and timestamps for a different local day', () => {
  const unknown = {
    phase: 'unknown',
    progress: null,
    minutesToSunrise: null,
    minutesToSunset: null,
  };
  expect(getSunProgress('2026-12-19T09:00', null, set)).toEqual(unknown);
  expect(getSunProgress('2026-12-19T09:00', rise, rise)).toEqual(unknown);
  expect(getSunProgress('2026-12-20T01:00', rise, set)).toEqual(unknown);
  expect(formatDuration(312)).toBe('5h 12m');
  expect(formatDuration(362)).toBe('6h 02m');
  expect(formatDuration(6)).toBe('6m');
  expect(formatDuration(null)).toBe('—');
});
