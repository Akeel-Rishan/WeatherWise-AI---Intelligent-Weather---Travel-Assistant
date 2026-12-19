import { expect, it } from 'vitest';

import {
  createRecordBody,
  listRecordsQuery,
  patchRecordBody,
  recordLocationInput,
} from './history.schemas.js';

const location = {
  name: 'Colombo',
  admin1: null,
  country: 'Sri Lanka',
  latitude: 6.9271,
  longitude: 79.8612,
};

it('strips control characters and trims or collapses whitespace before checking lengths', () => {
  expect(
    recordLocationInput.parse({
      ...location,
      name: '  Colombo\t  City\u0000 ',
      admin1: ' Western\n Province ',
      country: ' Sri Lanka\u0007 ',
    }),
  ).toMatchObject({ name: 'Colombo City', admin1: 'Western Province', country: 'Sri Lanka' });
  expect(patchRecordBody.parse({ notes: '  \u0000\t  ' }).notes).toBeNull();
  expect(patchRecordBody.parse({ notes: '  one\u0000  two  ' }).notes).toBe('one  two');
  expect(patchRecordBody.safeParse({ notes: 'x'.repeat(501) }).success).toBe(false);
  expect(recordLocationInput.safeParse({ ...location, name: ' \u0000 ' }).success).toBe(false);
  expect(recordLocationInput.safeParse({ ...location, name: 'x'.repeat(121) }).success).toBe(false);
});

it('applies defaults, validates real calendar days, and rejects empty or unknown writes', () => {
  const body = { location, startDate: '2026-12-01', endDate: '2026-12-03' };
  expect(createRecordBody.parse(body).unit).toBe('celsius');
  expect(createRecordBody.safeParse({ ...body, startDate: '2026-02-30' }).success).toBe(false);
  expect(createRecordBody.safeParse({ ...body, notes: null, weatherData: [] }).success).toBe(false);
  expect(patchRecordBody.safeParse({ bogus: true }).success).toBe(false);
  expect(patchRecordBody.safeParse({}).error?.issues[0].message).toBe('No changes provided');
  expect(patchRecordBody.parse({ notes: null })).toEqual({ notes: null });
});

it('validates safe pagination, sort and overlapping filter bounds', () => {
  expect(listRecordsQuery.parse({})).toEqual({
    page: 1,
    pageSize: 10,
    sortBy: 'createdAt',
    order: 'desc',
  });
  expect(listRecordsQuery.parse({ page: '2', pageSize: '50', dateTo: '2026-12-02' })).toMatchObject(
    {
      page: 2,
      pageSize: 50,
      dateTo: '2026-12-02',
    },
  );
  for (const invalid of [
    { page: '0' },
    { page: 'NaN' },
    { page: '9007199254740992' },
    { pageSize: '51' },
    { pageSize: ['10'] },
    { sortBy: 'foo' },
    { dateFrom: '2026-02-30' },
    { dateFrom: '2026-12-05', dateTo: '2026-12-04' },
  ])
    expect(listRecordsQuery.safeParse(invalid).success).toBe(false);
});
