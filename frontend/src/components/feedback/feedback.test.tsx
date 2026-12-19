import { QueryClientProvider, onlineManager, useQuery } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { toast } from 'sonner';
import { afterEach, expect, it, vi } from 'vitest';

import { errorView, type AppErrorView } from '@/lib/errors';
import { createQueryClient } from '@/lib/query-client';

import { ErrorState, type ErrorStateVariant } from './error-state';
import { LiveRegion } from './live-region';
import { OfflineBanner } from './offline-banner';
import { RetryButton } from './retry-button';
import { SectionErrorBoundary } from './section-error-boundary';

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it.each([
  ['offline', "You're offline", 'Check your internet connection and try again.'],
  [
    'network',
    "Can't reach WeatherWise",
    "The server isn't responding. Check your connection and try again.",
  ],
  ['timeout', 'That took too long', 'The weather service is slow right now. Please try again.'],
  ['rate-limited', 'Too many requests', 'Please wait a moment and try again.'],
  [
    'upstream',
    'Weather provider unavailable',
    "Our weather source isn't responding right now. Saved data will be used when available.",
  ],
  ['validation', "That request couldn't be completed", 'Check your selection and try again.'],
  ['not-found', 'Not found', "We couldn't find what you requested."],
  ['parse', 'Unexpected response', "We received data we couldn't read. Please try again."],
  ['unknown', 'Something went wrong', 'Please try again.'],
] satisfies [AppErrorView['kind'], string, string][])(
  'renders the copy and icon for %s',
  (kind, title, message) => {
    const { container } = render(<ErrorState variant="inline" error={errorView(kind)} />);
    expect(screen.getByRole('heading', { name: title })).toBeVisible();
    expect(screen.getByText(message)).toBeVisible();
    expect(container.querySelector(`[data-error-icon="${kind}"]`)).toBeInTheDocument();
  },
);

it.each(['card', 'inline', 'banner', 'compact'] satisfies ErrorStateVariant[])(
  'uses the %s variant and alerts only for the dynamic banner',
  (variant) => {
    const { container } = render(
      <ErrorState
        variant={variant}
        error={errorView('network', { requestId: 'hidden' })}
        dynamic
      />,
    );
    expect(container.querySelector(`[data-error-variant="${variant}"]`)).toBeVisible();
    expect(Boolean(screen.queryByRole('alert'))).toBe(variant === 'banner');
    expect(screen.queryByText(/Reference/)).toBeNull();
  },
);

it('offers keyboard retry and reference copy without taking focus', async () => {
  const user = userEvent.setup();
  const write = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
  const retry = vi.fn();
  function Form({ failed = false }: { failed?: boolean }) {
    return (
      <LiveRegion>
        <input aria-label="Search" />
        {failed && (
          <ErrorState
            variant="card"
            error={errorView('upstream', { requestId: 'wx-5' })}
            onRetry={retry}
          />
        )}
      </LiveRegion>
    );
  }
  const { rerender } = render(<Form />);
  const input = screen.getByRole('textbox');
  input.focus();
  rerender(<Form failed />);
  expect(input).toHaveFocus();
  await user.tab();
  await user.keyboard('{Enter}');
  expect(write).toHaveBeenCalledWith('wx-5');
  expect(screen.getByText('Reference copied.')).toBeInTheDocument();
  await user.tab();
  await user.keyboard('{Enter}');
  expect(retry).toHaveBeenCalledOnce();
});

it('sets retrying busy state, counts down with five-second announcements, and cleans up', () => {
  vi.useFakeTimers();
  const click = vi.fn();
  const { rerender, unmount } = render(
    <LiveRegion>
      <RetryButton isRetrying onRetry={click} />
    </LiveRegion>,
  );
  const button = screen.getByRole('button', { name: 'Retrying…' });
  expect(button).toBeDisabled();
  expect(button).toHaveAttribute('aria-busy', 'true');
  rerender(
    <LiveRegion>
      <RetryButton retryAfterSeconds={11} onRetry={click} />
    </LiveRegion>,
  );
  expect(button).toHaveTextContent('Retry in 11s');
  act(() => {
    vi.advanceTimersByTime(1000);
  });
  expect(screen.getByText('Retry in 10 seconds.')).toBeInTheDocument();
  act(() => {
    vi.advanceTimersByTime(1000);
  });
  expect(button).toHaveTextContent('Retry in 9s');
  expect(screen.queryByText('Retry in 9 seconds.')).toBeNull();
  act(() => {
    vi.advanceTimersByTime(4000);
  });
  expect(screen.getByText('Retry in 5 seconds.')).toBeInTheDocument();
  act(() => {
    vi.advanceTimersByTime(5000);
  });
  expect(button).toBeEnabled();
  expect(screen.getByText('Retry is available.')).toBeInTheDocument();
  button.click();
  expect(click).toHaveBeenCalledOnce();
  unmount();
  expect(vi.getTimerCount()).toBe(0);
});

it('isolates a crashing widget and reloads it without affecting siblings', async () => {
  const user = userEvent.setup();
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  const reset = vi.fn();
  function Widget() {
    const [crash, setCrash] = useState(false);
    if (crash) throw new Error('Test widget');
    return (
      <button type="button" onClick={() => setCrash(true)}>
        Crash widget
      </button>
    );
  }
  render(
    <>
      <div>Independent widget</div>
      <SectionErrorBoundary label="the widget" onReset={reset}>
        <Widget />
      </SectionErrorBoundary>
    </>,
  );
  await user.click(screen.getByRole('button', { name: 'Crash widget' }));
  expect(screen.getByRole('heading', { name: "Couldn't display the widget" })).toBeVisible();
  expect(screen.getByText('Independent widget')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Reload this section' }));
  expect(reset).toHaveBeenCalledOnce();
  expect(screen.getByRole('button', { name: 'Crash widget' })).toBeVisible();
});

it('announces loss of connectivity and refetches a fresh active query once on return', async () => {
  const connection = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
  const backOnline = vi.spyOn(toast, 'success').mockReturnValue('toast');
  const client = createQueryClient();
  const queryFn = vi.fn().mockResolvedValue('Forecast data');
  function Reading() {
    const query = useQuery({ queryKey: ['reading'], queryFn, staleTime: 300_000 });
    return <div>{query.data}</div>;
  }
  const view = render(
    <QueryClientProvider client={client}>
      <LiveRegion>
        <OfflineBanner />
        <Reading />
      </LiveRegion>
    </QueryClientProvider>,
  );
  try {
    expect(await screen.findByText('Forecast data')).toBeVisible();
    act(() => {
      connection.mockReturnValue(false);
      window.dispatchEvent(new Event('offline'));
    });
    expect(onlineManager.isOnline()).toBe(false);
    const message = "You're offline. Showing saved data where available.";
    expect(screen.getByRole('heading', { name: message })).toBeVisible();
    expect(view.container.querySelector('[data-weather-live]')).toHaveTextContent(message);
    expect(screen.getByText('Forecast data')).toBeVisible();
    expect(queryFn).toHaveBeenCalledOnce();
    act(() => {
      connection.mockReturnValue(true);
      window.dispatchEvent(new Event('online'));
    });
    expect(screen.queryByRole('heading', { name: message })).toBeNull();
    await waitFor(() => expect(queryFn).toHaveBeenCalledTimes(2));
    expect(backOnline).toHaveBeenCalledOnce();
  } finally {
    onlineManager.setOnline(true);
    client.clear();
  }
});
