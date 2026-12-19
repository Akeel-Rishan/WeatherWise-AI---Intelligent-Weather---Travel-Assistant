import { render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import DevelopmentStatesPage from './page';

vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('not-found-test');
  },
}));
vi.mock('@/app/dev/states/state-playground', () => ({
  StatePlayground: () => <h1>Frontend states</h1>,
}));
afterEach(() => vi.unstubAllEnvs());

it('returns notFound in production', async () => {
  vi.stubEnv('NODE_ENV', 'production');
  await expect(DevelopmentStatesPage()).rejects.toThrow('not-found-test');
});

it('renders the playground in development', async () => {
  vi.stubEnv('NODE_ENV', 'development');
  render(await DevelopmentStatesPage());
  expect(screen.getByRole('heading', { name: 'Frontend states' })).toBeVisible();
});
