import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

import { popularLocations } from '@/config/popular-locations';
import { useLocationStore } from '@/stores/location-store';

import { DashboardContent } from './dashboard-content';

vi.mock('@/components/layout/system-status', () => ({
  SystemStatus: () => <div>System status</div>,
}));

function renderDashboard() {
  const client = new QueryClient();
  return render(
    <QueryClientProvider client={client}>
      <DashboardContent />
    </QueryClientProvider>,
  );
}

it('shows a skeleton until persistence finishes, then displays the stored selection without an empty state', async () => {
  const [colombo] = popularLocations;
  useLocationStore.getState().selectLocation(colombo);
  renderDashboard();
  expect(screen.getByLabelText('Loading selected location')).toBeVisible();
  expect(screen.queryByText('Where do you want the forecast for?')).toBeNull();
  expect(screen.queryByRole('heading', { name: 'Selected location' })).toBeNull();
  await act(async () => {
    await useLocationStore.persist.rehydrate();
  });
  expect(screen.getByRole('heading', { name: 'Selected location' })).toBeVisible();
  expect(screen.getByText('6.9271°N, 79.8612°E')).toBeVisible();
  expect(screen.queryByText('Where do you want the forecast for?')).toBeNull();
});

it('shows the empty Dashboard and replaces it after a popular destination is selected', async () => {
  useLocationStore.setState({ selectedLocation: null, recentLocations: [] });
  await useLocationStore.persist.rehydrate();
  renderDashboard();
  expect(
    screen.getByRole('heading', { name: 'Where do you want the forecast for?' }),
  ).toBeVisible();
  expect(screen.getByText('System status')).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'Kandy' }));
  expect(screen.getByRole('heading', { name: 'Selected location' })).toHaveFocus();
  expect(screen.getByRole('button', { name: 'Change location' })).toBeVisible();
  expect(screen.getByRole('heading', { name: 'Current weather and forecast' })).toBeVisible();
});
