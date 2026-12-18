import { expect, test } from 'vitest';

import { navigation } from '@/config/navigation';

test('defines the six workspace routes in display order', () => {
  expect(navigation.map(({ href }) => href)).toEqual([
    '/',
    '/assistant',
    '/travel-planner',
    '/map',
    '/history',
    '/about',
  ]);
});
