import { test as base } from './test';
import { API, seedRecord } from './api';
import type { CreateSavedRecord, SavedRecordDetail } from '@/types/history';
import { popularLocations } from '@/config/popular-locations';

export const test = base.extend<{
  saved: {
    create(overrides?: Partial<CreateSavedRecord>): Promise<SavedRecordDetail>;
    track(id: string): void;
  };
}>({
  saved: async ({ request }, runFixture, testInfo) => {
    const ids = new Set<string>();
    const baseLocation = popularLocations[0];
    const tag = '[e2e:' + testInfo.testId + ':' + testInfo.repeatEachIndex + ']';
    const offset = (testInfo.parallelIndex + 1) * 0.0004 + testInfo.repeatEachIndex * 0.0001;
    try {
      await runFixture({
        track: (id) => {
          ids.add(id);
        },
        create: async (overrides = {}) => {
          const record = await seedRecord(request, {
            location: {
              name: baseLocation.name,
              admin1: baseLocation.admin1,
              country: baseLocation.country,
              latitude: baseLocation.latitude + offset,
              longitude: baseLocation.longitude,
            },
            startDate: '2026-12-01',
            endDate: '2026-12-10',
            unit: 'celsius',
            notes: tag + ' Field observations',
            ...overrides,
          });
          ids.add(record.id);
          return record;
        },
      });
    } finally {
      for (const id of ids) {
        const response = await request.delete(API + '/api/history/' + id);
        if (!response.ok() && response.status() !== 404)
          throw new Error('E2E record cleanup failed.');
      }
    }
  },
});

export { expect } from './test';
