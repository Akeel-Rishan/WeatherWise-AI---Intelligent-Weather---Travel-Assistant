import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

import { TooltipProvider } from '@/components/ui/tooltip';
import {
  explorerColombo,
  fortyDays,
  historicalColombo,
  missingHistory,
  preliminaryHistory,
} from '@/test/fixtures/historical/fixtures';
import type { HistoricalWeatherResult } from '@/types/historical';

import { ExplorerResults } from './explorer-results';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('next/dynamic', () => ({ default: () => () => <div data-testid="plot" /> }));

function show(result: HistoricalWeatherResult) {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <TooltipProvider>
        <ExplorerResults result={result} location={explorerColombo.location} />
      </TooltipProvider>
    </QueryClientProvider>,
  );
}

it('matches all six statistics and offers the corresponding chart tables', async () => {
  const user = userEvent.setup();
  const { container } = show(historicalColombo);
  for (const [name, expected] of [
    ['Lowest temperature', '24°C'],
    ['Highest temperature', '33.4°C'],
    ['Average temperature', '27.1°C'],
    ['Total rainfall', '46.9mm'],
    ['Rainy days', '8'],
    ['Wettest day', '10mm'],
  ]) {
    const article = screen.getByRole('article', { name });
    expect(article.textContent?.replace(/\s/g, '')).toContain(expected);
  }
  expect(screen.getByRole('img', { name: /Temperature trend for 10 days/ })).toHaveAccessibleName(
    /33.4°C/,
  );
  expect(screen.getByRole('img', { name: /Rainfall for 10 days/ })).toHaveAccessibleName(/46.9 mm/);
  await user.click(screen.getAllByText('View data as table')[0]);
  expect(within(screen.getAllByRole('table')[0]).getAllByRole('row')).toHaveLength(11);
  expect(container).not.toHaveTextContent(/NaN|undefined/);
});

it('exposes missing and preliminary data, and sorts and pages 40 daily records', async () => {
  const user = userEvent.setup();
  const { unmount } = show({
    ...missingHistory,
    daily: preliminaryHistory.daily.map((day, index) => ({
      ...missingHistory.daily[index],
      provisional: day.provisional,
    })),
    stats: { ...missingHistory.stats, provisionalDays: 3 },
  });
  expect(screen.getByText(/latest 3 days use preliminary model data/)).toBeVisible();
  expect(screen.getByText(/isn’t available for 5 of 10 days/)).toBeVisible();
  expect(
    within(screen.getByRole('table', { name: 'Daily historical weather by date' })).getAllByText(
      'Preliminary',
    ),
  ).toHaveLength(3);
  unmount();
  show(fortyDays);
  const table = screen.getByRole('table', { name: 'Daily historical weather by date' });
  const pages = screen.getByRole('navigation', { name: 'Historical record pages' });
  expect(within(table).getAllByRole('row')).toHaveLength(16);
  await user.click(within(pages).getByRole('button', { name: 'Next page' }));
  expect(within(pages).getByText('Rows 16–30 of 40')).toBeVisible();
  await user.click(within(table).getByRole('button', { name: 'Date, change sort order' }));
  expect(within(table).getAllByRole('columnheader')[0]).toHaveAttribute('aria-sort', 'descending');
  expect(within(pages).getByText('Rows 1–15 of 40')).toBeVisible();
});
