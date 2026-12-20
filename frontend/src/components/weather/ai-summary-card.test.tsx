import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/components/ui/tooltip';
import { popularLocations } from '@/config/popular-locations';
import { getAiSummary } from '@/lib/api/summary';
import { getNowInTimezone } from '@/lib/local-time';
import { getSummaryPeriod, summaryPeriodBoundaries } from '@/lib/summary/period';
import { useSettingsStore } from '@/stores/settings-store';
import { summaryFixture } from '@/test/fixtures/weather/summary';
import { colomboWeather } from '@/test/fixtures/weather/fixtures';
import { ApiError } from '@/types/api';
import { periodBoundaries } from '../../../../backend/src/modules/ai/summary/period';
import { AiSummaryCard, AiSummarySection } from './ai-summary-card';
import { AiSummarySkeleton, SUMMARY_CARD_MIN_HEIGHT } from './ai-summary-skeleton';

vi.mock('@/lib/api/summary', () => ({ getAiSummary: vi.fn() }));
const clock = vi.hoisted(() => ({ iso: '2026-12-19T09:30:00Z' }));
vi.mock('@/hooks/use-now', () => ({ useNow: () => new Date(clock.iso) }));
const api = vi.mocked(getAiSummary);
beforeEach(() => {
  clock.iso = '2026-12-19T09:30:00Z';
  api.mockReset().mockResolvedValue(summaryFixture);
  useSettingsStore.getState().setTemperatureUnit('celsius');
});
it('matches backend boundaries and evaluates the location date rather than the browser date', () => {
  const instant = new Date('2026-12-19T07:00:00Z');
  expect(summaryPeriodBoundaries).toEqual(periodBoundaries);
  expect(
    ['Asia/Colombo', 'Pacific/Auckland', 'America/Los_Angeles'].map((zone) =>
      getSummaryPeriod(getNowInTimezone(zone, instant).dateIso),
    ),
  ).toEqual(['afternoon', 'evening', 'night']);
});
it('renders plain text and honest template attribution with accessible actions', () => {
  const data = {
    ...summaryFixture,
    summary: { text: '<b>Weather update</b>' },
    mode: 'template' as const,
    basis: { ...summaryFixture.basis, stale: true },
  };
  const { container } = render(
    <TooltipProvider>
      <AiSummaryCard data={data} />
    </TooltipProvider>,
  );
  expect(screen.getByText('<b>Weather update</b>')).toBeVisible();
  expect(container.querySelector('b')).toBeNull();
  expect(screen.getByText('Auto summary')).toBeVisible();
  expect(screen.queryByText('AI-generated')).not.toBeInTheDocument();
  expect(screen.getByText('Saved data')).toBeVisible();
  expect(screen.getByRole('list', { name: 'Weather tips' })).toHaveTextContent(
    'Carry an umbrella.',
  );
  expect(screen.getByRole('link', { name: 'Ask a follow-up' })).toHaveAttribute(
    'href',
    '/assistant?q=How%20does%20the%20rest%20of%20today%20look%3F',
  );
  expect(screen.getByRole('region', { name: 'This afternoon' }).className).toContain(
    SUMMARY_CARD_MIN_HEIGHT,
  );
});
it('uses the same reserved height while loading', () => {
  render(<AiSummarySkeleton />);
  expect(screen.getByRole('region', { name: 'Loading weather summary' }).className).toContain(
    SUMMARY_CARD_MIN_HEIGHT,
  );
});
const section = (props: { ready: boolean; online: boolean }) => (
  <AiSummarySection location={popularLocations[0]} overview={colomboWeather} {...props} />
);
function wrapper({ children }: { children: React.ReactNode }) {
  return <TooltipProvider>{children}</TooltipProvider>;
}
it('waits until overview is ready, then uses the existing location and unit', async () => {
  const client = new QueryClient();
  const { rerender, unmount } = render(
    <QueryClientProvider client={client}>
      {section({ ready: false, online: true })}
    </QueryClientProvider>,
    { wrapper },
  );
  expect(api).not.toHaveBeenCalled();
  rerender(
    <QueryClientProvider client={client}>
      {section({ ready: true, online: true })}
    </QueryClientProvider>,
  );
  expect(await screen.findByText('AI-generated')).toBeVisible();
  expect(api).toHaveBeenCalledWith(expect.objectContaining({ unit: 'celsius' }), {
    signal: expect.any(AbortSignal),
  });
  rerender(
    <QueryClientProvider client={client}>
      {section({ ready: true, online: false })}
    </QueryClientProvider>,
  );
  expect(screen.queryByText('AI-generated')).not.toBeInTheDocument();
  unmount();
  client.clear();
});
it('shows Retry for 429 and does not retry the API request automatically', async () => {
  const client = new QueryClient();
  api.mockRejectedValue(
    new ApiError({ code: 'RATE_LIMITED', message: 'Cooldown', retryAfterSeconds: 10 }, 429),
  );
  const { unmount } = render(
    <QueryClientProvider client={client}>
      {section({ ready: true, online: true })}
    </QueryClientProvider>,
    { wrapper },
  );
  expect(await screen.findByText('Summary unavailable right now.')).toBeVisible();
  expect(screen.getByRole('button', { name: /Retry in/ })).toBeDisabled();
  await waitFor(() => expect(api).toHaveBeenCalledTimes(1));
  unmount();
  client.clear();
});

it('holds the same-unit card on period rollover and refreshes the period key', async () => {
  const client = new QueryClient();
  clock.iso = '2026-12-19T06:29:00Z';
  api.mockResolvedValueOnce({ ...summaryFixture, period: 'morning', title: 'This morning' });
  let resolve!: (value: typeof summaryFixture) => void;
  api.mockImplementationOnce(
    () =>
      new Promise((done) => {
        resolve = done;
      }),
  );
  const view = () => (
    <QueryClientProvider client={client}>
      {section({ ready: true, online: true })}
    </QueryClientProvider>
  );
  const { rerender, unmount } = render(view(), { wrapper });
  await screen.findByRole('region', { name: 'This morning' });
  clock.iso = '2026-12-19T06:30:00Z';
  rerender(view());
  expect(screen.getByRole('region', { name: 'This morning' })).toHaveAttribute('aria-busy', 'true');
  expect(
    client
      .getQueryCache()
      .getAll()
      .map((query) => query.queryKey.slice(-2)),
  ).toEqual([
    ['morning', '2026-12-19'],
    ['afternoon', '2026-12-19'],
  ]);
  await waitFor(() => expect(api).toHaveBeenCalledTimes(2));
  await act(async () => resolve(summaryFixture));
  expect(await screen.findByRole('region', { name: 'This afternoon' })).toBeVisible();
  unmount();
  client.clear();
});

it('keeps the summary slot hidden after a weather upstream error', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
  api.mockRejectedValue(
    new ApiError({ code: 'UPSTREAM_ERROR', message: 'Weather service unavailable' }, 502),
  );
  const { unmount } = render(
    <QueryClientProvider client={client}>
      {section({ ready: true, online: true })}
    </QueryClientProvider>,
    { wrapper },
  );
  await waitFor(() => expect(api).toHaveBeenCalledTimes(2));
  await waitFor(() => expect(screen.queryByLabelText('Loading weather summary')).toBeNull());
  expect(screen.queryByText('Summary unavailable right now.')).toBeNull();
  unmount();
  client.clear();
});
