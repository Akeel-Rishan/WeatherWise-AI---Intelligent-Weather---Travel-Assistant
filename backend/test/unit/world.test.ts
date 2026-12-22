import { expect, it } from 'vitest';
import { forecastFor } from '../fakes/world/forecast.js';
import { fakeUpstream } from '../fakes/fake-upstream.js';
import { openMeteoForecastSchema } from '../../src/modules/weather/providers/open-meteo-forecast.provider.js';

it('builds seven repeatable timezone-local days', () => {
  const first = forecastFor('losAngeles');
  expect(first.daily.time).toHaveLength(7);
  expect(first.current.time).toBe('2026-12-18T19:00');
  expect(first).toEqual(forecastFor('losAngeles'));
  expect(openMeteoForecastSchema.safeParse(first).success).toBe(true);
  expect(forecastFor('kathmandu').current.time).toBe('2026-12-19T08:45');
});

it('scopes a failure sequence to the specified coordinates and serves a PNG', async () => {
  const world = await fakeUpstream({ world: true });
  try {
    world.setScenario(
      '/v1/forecast',
      { kind: 'sequence', items: [{ kind: 'status', code: 503 }, { kind: 'malformed' }] },
      { lat: 6.93, lon: 79.86 },
    );
    const endpoint = world.origin + '/v1/forecast?latitude=6.93&longitude=79.86';
    expect((await fetch(endpoint)).status).toBe(503);
    await expect((await fetch(endpoint)).json()).rejects.toThrow();
    expect((await fetch(endpoint)).status).toBe(200);
    world.setScenario('/v1/forecast', { kind: 'nullArrays' }, { lat: 6.93, lon: 79.86 });
    const missing = (await (await fetch(endpoint)).json()) as ReturnType<typeof forecastFor>;
    expect(missing.hourly.precipitation_probability).toHaveLength(168);
    expect(missing.hourly.precipitation_probability.every((value) => value === null)).toBe(true);
    const kandy = world.origin + '/v1/forecast?latitude=7.29&longitude=80.64';
    const unaffected = (await (await fetch(kandy)).json()) as ReturnType<typeof forecastFor>;
    expect(unaffected.hourly.precipitation_probability).toContain(10);
    world.setScenario('/v1/forecast', { kind: 'truncateArrays' }, { lat: 6.93, lon: 79.86 });
    const truncated = (await (await fetch(endpoint)).json()) as ReturnType<typeof forecastFor>;
    expect(truncated.hourly.temperature_2m).toHaveLength(1);
    expect(truncated.hourly.time).toHaveLength(168);
    const tile = await fetch(world.origin + '/tiles/1/0/0.png');
    expect(tile.headers.get('content-type')).toBe('image/png');
    const encoded = Buffer.from(await tile.arrayBuffer());
    expect(encoded.readUInt32BE(16)).toBe(256);
    expect(encoded.readUInt32BE(20)).toBe(256);
    expect(world.count('/v1/forecast')).toBe(6);
  } finally {
    await world.close();
  }
});
