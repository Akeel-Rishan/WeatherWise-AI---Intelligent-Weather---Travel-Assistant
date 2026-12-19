import { afterEach, expect, it, vi } from 'vitest';

import { historicalColombo, savedHistory } from '@/test/fixtures/historical/fixtures';

import { getHistoricalWeather } from './historical';
import { createSavedRecord } from './history';

afterEach(() => vi.unstubAllGlobals());

const request = {
  lat: 6.9271,
  lon: 79.8612,
  startDate: '2026-12-01',
  endDate: '2026-12-10',
  unit: 'celsius',
} as const;
const record = {
  location: savedHistory.location,
  startDate: request.startDate,
  endDate: request.endDate,
  unit: request.unit,
  notes: null,
};

it('parses the captured historical response and rejects mismatched units', async () => {
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValueOnce(Response.json({ success: true, data: historicalColombo }))
      .mockResolvedValueOnce(Response.json({ success: true, data: historicalColombo })),
  );
  await expect(getHistoricalWeather(request)).resolves.toEqual(historicalColombo);
  await expect(getHistoricalWeather({ ...request, unit: 'fahrenheit' })).rejects.toMatchObject({
    code: 'INVALID_RESPONSE',
  });
});

it('POSTs JSON and preserves the duplicate record ID from the error envelope', async () => {
  const fetch = vi
    .fn<typeof globalThis.fetch>()
    .mockResolvedValueOnce(Response.json({ success: true, data: savedHistory }, { status: 201 }))
    .mockResolvedValueOnce(
      Response.json(
        {
          success: false,
          error: {
            code: 'CONFLICT',
            message: 'Already saved',
            details: { existingId: savedHistory.id },
          },
        },
        { status: 409 },
      ),
    );
  vi.stubGlobal('fetch', fetch);
  await expect(createSavedRecord(record)).resolves.toMatchObject({
    id: savedHistory.id,
    units: { temperature: '°C' },
    integrity: 'ok',
  });
  expect(fetch).toHaveBeenCalledWith(
    expect.stringMatching(/\/api\/history$/),
    expect.objectContaining({
      method: 'POST',
      body: JSON.stringify(record),
      headers: { 'Content-Type': 'application/json' },
      signal: expect.any(AbortSignal),
    }),
  );
  await expect(createSavedRecord(record)).rejects.toMatchObject({
    status: 409,
    details: { existingId: savedHistory.id },
  });
});
