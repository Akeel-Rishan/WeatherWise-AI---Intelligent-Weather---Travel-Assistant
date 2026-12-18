import { expect, it } from 'vitest';

import { cn } from '@/lib/utils';

it('merges conflicting utilities and deduplicates classes', () => {
  expect(cn('px-2 text-sm', ['text-sm', 'font-medium'], { hidden: false }, 'px-4')).toBe(
    'text-sm font-medium px-4',
  );
});
