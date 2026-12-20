import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { activityIds, activityProfiles, recognizeActivity } from './activity-profiles.js';
import { interpolate, trapezoid } from './curves.js';
import { validateProfile } from './profile.schema.js';
import { getWeatherCondition } from '../weather/lib/weather-codes.js';
import { hourlyData, overviewData } from '../weather/weather.schemas.js';
import type { HourlyForecastItem } from '../weather/weather.types.js';
import { daylightAtHour } from './scoring/daylight.js';
import { labelFor } from './scoring/labels.js';
import { scoreHour } from './scoring/score-hour.js';
import { activityBlocks, aggregateScore, findWindows, pickTopWindows } from './scoring/windows.js';
import { buildReasons } from './scoring/reasons.js';
import { hazardsFor, hasOfficialWarnings } from './scoring/hazards.js';
import { createActivityPlanService } from './plan.service.js';
import { planResponse } from './plan.schemas.js';

const base: HourlyForecastItem = {
  time: '2026-12-19T12:00',
  isDay: true,
  temperature: 25,
  feelsLike: 25,
  precipitationProbability: 0,
  precipitation: 0,
  windSpeed: 10,
  windGusts: 18,
  uvIndex: 4,
  humidity: 55,
  visibilityKm: 20,
  cloudCover: 0,
  condition: getWeatherCondition(0, true),
};
const profile = activityProfiles.cricket;
const synthetic = (time: string, changes: Partial<HourlyForecastItem> = {}) => ({
  ...base,
  time: '2026-12-19T' + time,
  ...changes,
});

describe('calibration', () => {
  it.each(activityIds)(
    'bounds and monotonically reduces %s under progressively worse weather',
    (id) => {
      const profile = activityProfiles[id];
      const score = (value: Partial<HourlyForecastItem>) =>
        scoreHour({ ...base, ...value }, profile).score!;
      expect(score({})).toBeGreaterThanOrEqual(80);
      expect(score({ condition: getWeatherCondition(95, true) })).toBeLessThanOrEqual(15);
      expect(score({ precipitationProbability: 90, precipitation: 4 })).toBeLessThanOrEqual(20);
      if (['cricket', 'football', 'running', 'cycling', 'hiking'].includes(id))
        expect(
          score({}) - score({ feelsLike: 38, humidity: 85, uvIndex: 10 }),
        ).toBeGreaterThanOrEqual(25);
      for (const field of [
        'precipitationProbability',
        'precipitation',
        'windSpeed',
        'humidity',
        'visibilityKm',
      ] as const) {
        const values =
          field === 'visibilityKm'
            ? [30, 10, 5, 3, 1, 0]
            : field === 'precipitation'
              ? [0, 0.1, 0.5, 1, 2.5, 5]
              : [0, 10, 25, 50, 75, 100];
        const scores = values.map((value) => score({ [field]: value }));
        expect(scores.every((value, index) => !index || value <= scores[index - 1])).toBe(true);
      }
      const night = scoreHour({ ...base, isDay: false }, profile);
      expect(night.factors.uv).toBeNull();
      expect(night.coverage).toBe(1);
      if (profile.daylight === 'required')
        expect(night).toMatchObject({ score: null, ineligibleReason: 'After dark' });
      if (profile.daylight === 'preferred') {
        const { values, total } = Object.entries(night.factors).reduce(
          (acc, [key, value]) => {
            if (value !== null) {
              const weight = profile.weights[key as keyof typeof profile.weights];
              acc.values += weight * value;
              acc.total += weight;
            }
            return acc;
          },
          { values: 0, total: 0 },
        );
        expect(night.score).toBe(Math.round(values / total - profile.darkPenalty));
      }
    },
  );
  it('separates running from cricket, fog-sensitive photography and cold-sensitive beach trips', () => {
    const rain = { ...base, precipitationProbability: 60, precipitation: 0.4 };
    // Running 85 ideal base - .26 × 32 = 76.68. Cricket 100 - .34 × 70 = 76.2.
    expect(scoreHour(rain, activityProfiles.running).score).toBe(77);
    expect(scoreHour(rain, profile).score).toBe(76);
    const fog = { ...base, visibilityKm: 0.8 };
    const losses = activityIds.map(
      (id) =>
        scoreHour(base, activityProfiles[id]).score! - scoreHour(fog, activityProfiles[id]).score!,
    );
    expect(losses[activityIds.indexOf('photography')]).toBe(Math.max(...losses));
    expect(
      scoreHour({ ...base, feelsLike: 8, windSpeed: 35, windGusts: 55 }, activityProfiles.beach)
        .score,
    ).toBeLessThanOrEqual(40);
  });
});
it.each([
  { weights: { ...profile.weights, rain: 0.5 } },
  { weights: { ...profile.weights, rain: -0.34 } },
  {
    overrides: {
      wind: [
        [0, 100],
        [0, 10],
      ],
    },
  },
  { temperature: [20, 12, 30, 36] },
  { hours: { from: 22, to: 21 } },
  { hours: { from: -1, to: 21 } },
])('refuses invalid profile settings', (bad) => {
  expect(() => validateProfile({ ...profile, ...bad }, 'test')).toThrow(
    /Invalid activity profile test/,
  );
});
it('interpolates and clamps curves and the temperature trapezoid', () => {
  expect(
    [-2, 0, 5, 10, 12].map((v) =>
      interpolate(v, [
        [0, 100],
        [10, 0],
      ]),
    ),
  ).toEqual([100, 100, 50, 0, 0]);
  expect([10, 12, 16, 20, 30, 33, 36, 40].map((v) => trapezoid(v, profile.temperature))).toEqual([
    0, 0, 50, 100, 100, 50, 0, 0,
  ]);
});
it('uses the daylight midpoint and local hour before weighting and reports missing data', () => {
  const day = { sunrise: '2026-12-19T06:02', sunset: '2026-12-19T18:10' };
  expect(daylightAtHour(synthetic('06:00'), day).daylight).toBe(true);
  expect(daylightAtHour(synthetic('18:00'), day).daylight).toBe(false);
  expect(scoreHour(synthetic('08:00'), profile, day, '09:00').ineligibleReason).toBe(
    'Already passed',
  );
  expect(scoreHour(synthetic('18:00'), profile, day).ineligibleReason).toBe('After dark');
  expect(scoreHour({ ...base, visibilityKm: null }, profile)).toMatchObject({
    score: 100,
    confidence: 'high',
  });
  expect(scoreHour({ ...base, windSpeed: null, visibilityKm: null }, profile)).toMatchObject({
    score: 100,
    confidence: 'medium',
  });
  expect(
    scoreHour({ ...base, windSpeed: null, visibilityKm: null, humidity: null }, profile),
  ).toMatchObject({ score: 100, confidence: 'low' });
  expect(
    scoreHour({ ...base, precipitationProbability: null, precipitation: null }, profile).score,
  ).toBeNull();
  expect(scoreHour({ ...base, feelsLike: null }, profile).score).toBeNull();
});
it.each([
  [{ condition: getWeatherCondition(95, true) }, 'thunderstorm', 15],
  [{ precipitation: 5 }, 'heavy_rain', 20],
  [{ condition: getWeatherCondition(66, true) }, 'snow_or_ice', 25],
  [{ windGusts: 60 }, 'strong_gusts', 30],
  [{ feelsLike: 41 }, 'extreme_temperature', 25],
  [{ visibilityKm: 0.4 }, 'low_visibility', 25],
] as const)('applies %s weather caps', (raw, cap, maximum) => {
  const scored = scoreHour({ ...base, ...raw }, profile);
  expect(scored.capsApplied).toContain(cap);
  expect(scored.score).toBeLessThanOrEqual(maximum);
});
it('weights the weakest hour, requires contiguity and picks non-overlapping windows', () => {
  const hours = ['06:00', '07:00', '08:00', '09:00', '10:00', '11:00', '12:00'].map((time) =>
    scoreHour(synthetic(time), profile),
  );
  const scores = [90, 60, 90];
  expect(aggregateScore(hours.slice(0, 3).map((hour, i) => ({ ...hour, score: scores[i] })))).toBe(
    74,
  );
  expect(pickTopWindows(findWindows(hours, 3)).map((w) => w.start)).toEqual(['06:00', '09:00']);
  expect(findWindows([hours[0], hours[2]], 2)).toEqual([]);
  expect(activityBlocks(hours, profile).map((block) => block.start)).toEqual([
    '06:00',
    '08:00',
    '10:00',
    '12:00',
    '14:00',
    '16:00',
  ]);
  expect(findWindows(hours, 6)).toHaveLength(2);
});
it('maps label boundaries and formats reasons with metric scoring and display conversion', () => {
  expect([34, 35, 49, 50, 74, 75, null].map((score) => labelFor(score).label)).toEqual([
    'unfavourable',
    'less_suitable',
    'less_suitable',
    'moderate',
    'moderate',
    'highly_suitable',
    'insufficient_data',
  ]);
  const storms = scoreHour(
    {
      ...base,
      precipitationProbability: 85,
      precipitation: 2,
      condition: getWeatherCondition(95, true),
      feelsLike: 30,
    },
    profile,
  );
  const hazards = hazardsFor([storms], profile);
  expect(hazards).toMatchObject({ thunderstorm: true, heavyRain: true });
  expect(hasOfficialWarnings(hazards)).toBe(true);
  expect(buildReasons([storms], profile, 'fahrenheit').map((item) => item.text)).toEqual(
    expect.arrayContaining([
      'Rain chance peaks at 85% around 12 PM',
      'Comfortable temperatures (86°F–86°F)',
      'Thunderstorms in the forecast',
    ]),
  );
  expect(recognizeActivity('What about biking?')).toBe('cycling');
});
function fixture(file: string) {
  return JSON.parse(
    readFileSync(
      new URL('../../../../frontend/src/test/fixtures/weather/' + file + '.json', import.meta.url),
      'utf8',
    ),
  ).data;
}
it('scores the forecast identically in both units, handles horizon and validates dates', async () => {
  const data = overviewData.parse(fixture('colombo'));
  const hours = hourlyData.parse(fixture('colombo-hourly')).hourly;
  const hourlyByDate = Object.fromEntries(
    data.daily.map((row) => [
      row.date,
      hours.map((hour) => ({ ...hour, time: row.date + hour.time.slice(10) })),
    ]),
  );
  const weather = vi.fn().mockResolvedValue({ ...data, hourlyByDate });
  const service = createActivityPlanService({
    weather,
    clock: () => new Date('2026-12-19T03:00:00Z'),
  });
  const input = {
    lat: 6.9271,
    lon: 79.8612,
    activity: 'cricket' as const,
    outlook: true,
    unit: 'celsius' as const,
  };
  const c = await service.getActivityPlan(input);
  const f = await service.getActivityPlan({ ...input, unit: 'fahrenheit', outlook: false });
  expect(planResponse.parse(c).outlook).toHaveLength(7);
  expect(c.date).toBe('2026-12-19');
  expect(c.hours.find((hour) => hour.time === '07:00')?.ineligibleReason).toBe('Already passed');
  expect(f.hours.map((hour) => hour.score)).toEqual(c.hours.map((hour) => hour.score));
  expect(f.outlook).toBeUndefined();
  expect(f.rules.idealTemperature).toEqual({ min: 68, max: 86 });
  expect(
    (await service.getActivityPlan({ ...input, date: '2026-12-21' })).summary.horizonNote,
  ).toBeNull();
  expect(
    (await service.getActivityPlan({ ...input, date: '2026-12-22' })).summary.horizonNote,
  ).toBeTruthy();
  expect(
    (await service.getActivityPlan({ ...input, date: '2026-12-23' })).summary.confidence,
  ).not.toBe('high');
  await expect(service.getActivityPlan({ ...input, date: '2026-12-26' })).rejects.toThrow(
    'Date must be between 2026-12-19 and 2026-12-25 for this location',
  );
});
