// Step 25 section 11.3. Opt-in local smoke benchmark with deterministic forecasts.
import { expect, it } from 'vitest';
import { createTripService } from '../../src/modules/travel/plan.service.js';
import { tripBody } from '../../src/modules/travel/trip.schemas.js';
import { syntheticForecast } from '../../scripts/trip-fixtures.js';
import { pinnedClock } from '../helpers/clock.js';

it('reports seven-day trip planning latency with a warm forecast fixture', async () => {
  const forecast = syntheticForecast('perfect_mild');
  const service = createTripService({ weather: async () => forecast, clock: pinnedClock });
  const input = tripBody.parse({
    destination: { name: 'Colombo', latitude: 6.9271, longitude: 79.8612 },
    tripType: 'hiking_trip',
    activities: ['hiking'],
    when: 'next_7_days',
  });
  await service.getTripPlan(input);
  const samples: number[] = [];
  for (let index = 0; index < 25; index++) {
    const started = performance.now();
    const result = await service.getTripPlan(input);
    samples.push(performance.now() - started);
    expect(result.trip.days).toBe(7);
  }
  samples.sort((a, b) => a - b);
  const p95 = samples[Math.ceil(samples.length * 0.95) - 1];
  console.log({
    operation: '7-day trip with preloaded forecast',
    p95ms: Number(p95.toFixed(2)),
    budgetMs: 150,
    withinBudget: p95 < 150,
  });
});
