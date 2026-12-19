import { expect, it } from 'vitest';

import { recordListOptions } from './history.repository.js';
import { listRecordsQuery } from './history.schemas.js';

it('escapes percent, underscore and backslash in all four case-insensitive search fields', () => {
  const { where, select, orderBy } = recordListOptions(listRecordsQuery.parse({ q: 'foo%_\\bar' }));
  const expected = { contains: 'foo\\%\\_\\\\bar', mode: 'insensitive' };
  expect(where.OR).toEqual([
    { locationName: expected },
    { admin1: expected },
    { country: expected },
    { notes: expected },
  ]);
  expect(select).not.toHaveProperty('weatherData');
  expect(orderBy).toEqual([{ createdAt: 'desc' }, { id: 'desc' }]);
});

it('sets inclusive overlap predicates and uses the validated column plus id for ordering', () => {
  const from = recordListOptions(listRecordsQuery.parse({ dateFrom: '2026-12-05' })).where;
  const to = recordListOptions(listRecordsQuery.parse({ dateTo: '2026-12-07' })).where;
  expect(from).toMatchObject({
    startDate: undefined,
    endDate: { gte: new Date('2026-12-05T00:00:00.000Z') },
  });
  expect(to).toMatchObject({
    endDate: undefined,
    startDate: { lte: new Date('2026-12-07T00:00:00.000Z') },
  });
  const both = recordListOptions(
    listRecordsQuery.parse({
      dateFrom: '2026-12-05',
      dateTo: '2026-12-07',
      sortBy: 'locationName',
      order: 'asc',
      unit: 'fahrenheit',
    }),
  );
  expect(both.where).toMatchObject({
    startDate: to.startDate,
    endDate: from.endDate,
    unit: 'FAHRENHEIT',
  });
  expect(both.orderBy).toEqual([{ locationName: 'asc' }, { id: 'asc' }]);
});
