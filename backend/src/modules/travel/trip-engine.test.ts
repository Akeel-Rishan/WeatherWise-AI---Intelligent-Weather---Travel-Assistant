import { expect, it } from 'vitest';
import { syntheticForecast, tripInstant, tripScenarios } from '../../../scripts/trip-fixtures.js';
import { createTripService } from './plan.service.js';
import { tripBody, tripResponse } from './trip.schemas.js';
import { slotMetrics } from './engine/slot-metrics.js';
import { classifySlot } from './engine/slot-mode.js';
import { validateTripConfig } from './config/validate-config.js';
import { packingRules } from './config/packing-rules.js';
import { limits, slotHours } from './config/slots.js';
import { quantityFor } from './packing/quantities.js';
import { suggestionPools } from './config/suggestion-pools.js';
import { tripTypes } from './config/trip-types.js';
import { tripRange } from './engine/range.js';
import { overviewFacts } from './overview/facts.js';

const base = tripBody.parse({
  destination: { name: 'Ella', latitude: 6.8667, longitude: 81.0466 },
  tripType: 'hiking_trip',
  startDate: '2026-12-20',
  days: 3,
});
const service = (scenario: Parameters<typeof syntheticForecast>[0], timezone?: string) =>
  createTripService({
    weather: async () => syntheticForecast(scenario, timezone),
    clock: () => tripInstant,
  });
const essentials = (plan: Awaited<ReturnType<ReturnType<typeof service>['getTripPlan']>>) =>
  plan.packing.groups.flatMap((g) =>
    g.items.filter((i) => i.priority === 'essential').map((i) => i.label),
  );
it('validates rules, pool size, bounds and threshold order', () => {
  expect(() => validateTripConfig()).not.toThrow();
  expect(() => validateTripConfig({ rules: [...packingRules, packingRules[0]] })).toThrow(
    'Duplicate',
  );
  expect(() =>
    validateTripConfig({
      pools: {
        ...suggestionPools,
        hiking_trip: { ...suggestionPools.hiking_trip, indoor_day: [] },
      },
    }),
  ).toThrow('pool');
  expect(() =>
    validateTripConfig({ hours: { ...slotHours, evening: { from: 21, to: 17 } } }),
  ).toThrow('hours');
  expect(() => validateTripConfig({ thresholds: { ...limits, outdoor: 49 } })).toThrow(
    'thresholds',
  );
});
it('resolves dates in the destination time zone, including prior-day western time', async () => {
  const au = service('perfect_mild', 'Pacific/Auckland');
  const la = service('perfect_mild', 'America/Los_Angeles');
  expect((await au.getTravelWindow(0, 0)).localDate).toBe('2026-12-19');
  expect((await la.getTravelWindow(0, 0)).localDate).toBe('2026-12-18');
  expect(tripRange({ when: 'today' }, '2026-12-18').startDate).toBe('2026-12-18');
  expect(() => tripRange({ startDate: '2026-12-24', days: 3 }, '2026-12-18')).toThrow(
    '2026-12-18 and 2026-12-24',
  );
  expect(
    await au.getTripPlan({ ...base, when: 'today', startDate: undefined, days: undefined }),
  ).toMatchObject({
    days: [{ slots: { morning: { mode: 'passed' }, afternoon: { mode: 'outdoor' } } }],
  });
});
it.each([
  [49, 'indoor'],
  [50, 'flexible'],
  [64, 'flexible'],
  [65, 'outdoor'],
  [100, 'outdoor'],
] as const)('classifies %s at the score boundary', (score, mode) => {
  expect(classifySlot(score, slotMetrics([]), [], 'sightseeing').mode).toBe(mode);
});
it.each([
  [29, 'outdoor'],
  [30, 'flexible'],
  [59, 'flexible'],
  [60, 'indoor'],
] as const)('caps outdoors at %s rain chance for avoid-rain', (chance, mode) => {
  expect(
    classifySlot(100, { ...slotMetrics([]), rainChanceMax: chance }, ['avoid_rain'], 'sightseeing')
      .mode,
  ).toBe(mode);
});
it('handles the hard overrides and tightens the range with heat or child preferences', () => {
  for (const metrics of [
    { thunderstorm: true },
    { rainMm: 5 },
    { rainChanceMax: 85, rainMm: 2 },
    { gustMax: 55 },
    { feelsLikeMax: 41 },
    { feelsLikeMin: -10 },
    { visibilityMin: 0.49 },
  ])
    expect(classifySlot(100, { ...slotMetrics([]), ...metrics }, [], 'family_vacation').mode).toBe(
      'indoor',
    );
  expect(classifySlot(69, slotMetrics([]), ['with_children'], 'family_vacation').mode).toBe(
    'flexible',
  );
  expect(classifySlot(70, slotMetrics([]), ['with_children'], 'family_vacation').mode).toBe(
    'outdoor',
  );
  expect(
    classifySlot(
      100,
      { ...slotMetrics([]), feelsLikeMax: 35 },
      ['with_children'],
      'family_vacation',
    ).mode,
  ).toBe('indoor');
  expect(
    classifySlot(100, { ...slotMetrics([]), feelsLikeMax: 33 }, ['avoid_heat'], 'sightseeing').mode,
  ).toBe('flexible');
  expect(
    classifySlot(100, { ...slotMetrics([]), feelsLikeMax: 36 }, ['avoid_heat'], 'sightseeing').mode,
  ).toBe('indoor');
  expect(classifySlot(100, slotMetrics([]), [], 'business_travel').mode).toBe('flexible');
});
it('caps rain effects monotonically for all types and preference variants', () => {
  const order = { indoor: 0, flexible: 1, outdoor: 2 };
  for (const type of Object.keys(tripTypes) as (keyof typeof tripTypes)[])
    for (const prefs of [[], ['avoid_rain'], ['avoid_heat'], ['with_children']] as const)
      for (const score of [49, 50, 55, 64, 65, 70, 90, 100]) {
        const levels = [0, 10, 29, 30, 59, 60, 85, 100].map(
          (rainChanceMax, i) =>
            order[
              classifySlot(
                score,
                { ...slotMetrics([]), rainChanceMax, rainMm: i },
                [...prefs],
                type,
              ).mode
            ],
        );
        expect(levels.every((level, i) => !i || level <= levels[i - 1])).toBe(true);
      }
});
it.each(tripScenarios)('keeps %s slot scores and packing stable across units', async (scenario) => {
  const planner = service(scenario);
  const c = await planner.getTripPlan(base);
  const f = await planner.getTripPlan({ ...base, unit: 'fahrenheit' });
  const slots = (plan: typeof c) =>
    plan.days.map((day) => Object.values(day.slots).map((slot) => [slot.mode, slot.score]));
  expect(slots(c)).toEqual(slots(f));
  expect(c.packing.groups.flatMap((g) => g.items.map((i) => i.id))).toEqual(
    f.packing.groups.flatMap((g) => g.items.map((i) => i.id)),
  );
  expect(await planner.getTripPlan(base)).toEqual(c);
  expect(tripResponse.safeParse(c).success).toBe(true);
  if (scenario === 'stormy_windy')
    expect(
      slots(c)
        .flat()
        .every(([mode]) => mode === 'indoor'),
    ).toBe(true);
});

it('selects packing essentials for cool, beach, mild, business and light trips', async () => {
  const cool = await service('cool_rainy_hills').getTripPlan(base);
  expect(essentials(cool)).toEqual(
    expect.arrayContaining(['Warm jacket', 'Compact umbrella', 'Rain jacket or poncho']),
  );
  const beach = await service('hot_humid_coast').getTripPlan({
    ...base,
    tripType: 'beach_holiday',
  });
  expect(essentials(beach)).toEqual(
    expect.arrayContaining(['Sunscreen', 'Reusable water bottle', 'Swimwear']),
  );
  const mild = await service('perfect_mild').getTripPlan(base);
  expect(mild.packing.groups.find((g) => g.category === 'rain_protection')).toBeUndefined();
  const business = await service('cool_rainy_hills').getTripPlan({
    ...base,
    tripType: 'business_travel',
  });
  expect(business.packing.groups.flatMap((g) => g.items.map((i) => i.label)).join(' ')).not.toMatch(
    /swimwear|hiking shoes|trekking poles/i,
  );
  const light = await service('hot_humid_coast').getTripPlan({
    ...base,
    preferences: ['carry_light', 'with_children'],
  });
  expect(light.packing.counts.optional).toBe(0);
  expect(essentials(light)).toEqual(
    expect.arrayContaining(['Spare change of clothes for children']),
  );
  expect([1, 2, 5, 7].map(quantityFor.tops)).toEqual([2, 3, 6, 7]);
  expect([1, 2, 5, 7].map(quantityFor.bottoms)).toEqual([2, 2, 4, 4]);
});
it('reserves travel slots, earlier mornings, and rotates without repeated ideas', async () => {
  const planner = service('perfect_mild');
  const plan = await planner.getTripPlan({
    ...base,
    includeTravelDays: true,
    preferences: ['early_riser'],
  });
  expect(plan.days[0].slots.morning).toMatchObject({
    mode: 'travel',
    from: '05:00',
    suggestions: [],
  });
  expect(plan.days[2].slots.evening).toMatchObject({ mode: 'travel', suggestions: [] });
  expect(
    (await planner.getTripPlan({ ...base, includeTravelDays: true, days: 1 })).days[0].slots.evening
      .mode,
  ).not.toBe('travel');
  for (const day of plan.days) {
    const ideas = Object.values(day.slots).flatMap((slot) =>
      slot.suggestions.filter((item) => item.kind === 'idea').map((item) => item.text),
    );
    expect(new Set(ideas).size).toBe(ideas.length);
    expect(ideas.join(' ')).not.toMatch(/\d/);
  }
  expect(JSON.stringify(overviewFacts(plan))).not.toMatch(/Ella|6\.8667|81\.0466/);
  const week = await planner.getTripPlan({
    ...base,
    startDate: '2026-12-19',
    days: 7,
    activities: ['hiking', 'sightseeing', 'photography', 'picnic'],
  });
  expect(Buffer.byteLength(JSON.stringify(overviewFacts(week)))).toBeLessThanOrEqual(2048);
});
