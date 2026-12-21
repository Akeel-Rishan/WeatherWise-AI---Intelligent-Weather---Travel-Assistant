// Step 25 section 3. Provider fixtures remain compatible with the real schemas.
import { expect, it } from 'vitest';
import { archiveSchema } from '../../src/modules/weather/providers/open-meteo-archive.provider.js';
import { openMeteoForecastSchema } from '../../src/modules/weather/providers/open-meteo-forecast.provider.js';
import { recentSchema } from '../../src/modules/weather/providers/open-meteo-recent.provider.js';
import { payloads } from '../fakes/fake-upstream.js';

it('validates the committed Colombo forecast, partial forecast and archive captures', () => {
  expect(openMeteoForecastSchema.safeParse(payloads.forecast).success).toBe(true);
  expect(openMeteoForecastSchema.safeParse(payloads.partial).success).toBe(true);
  expect(archiveSchema.safeParse(payloads.archive).success).toBe(true);
  expect(recentSchema.safeParse(payloads.recent).success).toBe(true);
});
