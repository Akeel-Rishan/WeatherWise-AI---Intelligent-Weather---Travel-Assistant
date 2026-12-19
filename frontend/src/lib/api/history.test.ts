import { afterEach, expect, it, vi } from 'vitest';

import { historicalColombo, savedHistory } from '@/test/fixtures/historical/fixtures';
import { savedColombo, savedPages } from '@/test/fixtures/history/fixtures';
import { defaultListParams } from '@/lib/history/list-params';

import { getHistoricalWeather } from './historical';
import {
  createSavedRecord,
  deleteSavedRecord,
  getSavedRecord,
  listSavedRecords,
  refreshSavedRecord,
  updateSavedRecord,
} from './history';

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

it('validates all management responses and encodes literal search characters', async () => {
  const fetch = vi.fn<typeof globalThis.fetch>();
  const changed = { ...savedColombo, notes: null };
  const removed = { id: savedColombo.id, deleted: true };
  for (const data of [savedPages[0], savedColombo, changed, savedColombo, removed, { bad: true }]) {
    fetch.mockResolvedValueOnce(Response.json({ success: true, data }));
  }
  vi.stubGlobal('fetch', fetch);
  await expect(listSavedRecords({ ...defaultListParams, q: '%_' })).resolves.toEqual(savedPages[0]);
  expect(fetch.mock.calls[0][0]).toMatch(/q=%25_/);
  await expect(getSavedRecord(savedColombo.id)).resolves.toEqual(savedColombo);
  await expect(updateSavedRecord(savedColombo.id, { notes: null })).resolves.toEqual(changed);
  expect(fetch.mock.calls[2][1]).toMatchObject({ method: 'PATCH', body: '{"notes":null}' });
  await expect(refreshSavedRecord(savedColombo.id)).resolves.toEqual(savedColombo);
  expect(fetch.mock.calls[3][0]).toMatch(/\/refresh$/);
  expect(fetch.mock.calls[3][1]).toMatchObject({ method: 'POST' });
  await expect(deleteSavedRecord(savedColombo.id)).resolves.toEqual(removed);
  expect(fetch.mock.calls[4][1]).toMatchObject({ method: 'DELETE' });
  await expect(getSavedRecord(savedColombo.id)).rejects.toMatchObject({
    code: 'INVALID_RESPONSE',
    message: 'Unexpected response from server',
  });
});
