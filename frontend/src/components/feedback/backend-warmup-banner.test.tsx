import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { WarmupState } from '@/lib/backend-warmup';
import { BackendWarmupBanner } from './backend-warmup-banner';

const { announce, retry } = vi.hoisted(() => ({
  announce: vi.fn(),
  retry: vi.fn(async () => {}),
}));

let state: WarmupState;
let change: () => void;
vi.mock('./live-region', () => ({ useAnnounce: () => announce }));
vi.mock('@/lib/backend-warmup', () => ({
  backendWarmup: {
    snapshot: () => state,
    subscribe: (handler: () => void) => {
      change = handler;
      return () => {};
    },
    retry,
  },
}));

function renderBanner() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <BackendWarmupBanner />
    </QueryClientProvider>,
  );
}

function transition(next: WarmupState) {
  act(() => {
    state = next;
    change();
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  state = { status: 'unknown', since: 0 };
});
afterEach(() => vi.useRealTimers());

it('announces a cold wake once after 2.5 seconds and briefly shows readiness', () => {
  renderBanner();
  transition({ status: 'warming', since: Date.now() });
  act(() => vi.advanceTimersByTime(2499));
  expect(screen.queryByRole('region', { name: 'Server startup' })).toBeNull();
  act(() => vi.advanceTimersByTime(1));
  expect(screen.getByText('Waking up the server.')).toBeVisible();
  act(() => vi.advanceTimersByTime(9500));
  expect(announce.mock.calls).toEqual([['Waking up the server.']]);
  transition({ status: 'ready', since: Date.now() });
  act(() => vi.advanceTimersByTime(1));
  expect(screen.getByText('Server is ready.')).toBeVisible();
  act(() => vi.advanceTimersByTime(1800));
  expect(screen.queryByText('Server is ready.')).toBeNull();
});

it('stays hidden on a warm response and exposes retry when the gate exhausts its budget', async () => {
  renderBanner();
  transition({ status: 'ready', since: Date.now() });
  expect(screen.queryByRole('region', { name: 'Server startup' })).toBeNull();
  transition({ status: 'failed', since: Date.now() });
  expect(announce).toHaveBeenCalledWith('The server is taking too long to start.');
  await act(async () =>
    fireEvent.click(screen.getByRole('button', { name: 'Retry server connection' })),
  );
  expect(retry).toHaveBeenCalledOnce();
});
