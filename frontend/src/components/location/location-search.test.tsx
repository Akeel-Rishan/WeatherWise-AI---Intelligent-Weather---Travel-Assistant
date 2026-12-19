import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { LiveRegion } from '@/components/feedback/live-region';
import { shouldRetryQuery } from '@/lib/query-client';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { popularLocations } from '@/config/popular-locations';
import { searchLocations } from '@/lib/api/locations';
import { useLocationStore } from '@/stores/location-store';
import { ApiError } from '@/types/api';
import type { Location } from '@/types/location';

import { LocationSearch } from './location-search';

vi.mock('@/lib/api/locations', () => ({ searchLocations: vi.fn(), reverseGeocode: vi.fn() }));
const search = vi.mocked(searchLocations);
const [colombo, kandy] = popularLocations;
const london = popularLocations[6];
const londonResults = [
  london,
  {
    ...london,
    id: 'london:ca',
    admin1: 'Ontario',
    country: 'Canada',
    countryCode: 'CA',
    displayName: 'London, Ontario, Canada',
  },
  {
    ...london,
    id: 'london:ky',
    admin1: 'Kentucky',
    country: 'United States',
    countryCode: 'US',
    displayName: 'London, Kentucky, United States',
  },
];

function apiResult(
  query: string,
  results: Location[],
  stale = false,
): Awaited<ReturnType<typeof searchLocations>> {
  return {
    query,
    results,
    count: results.length,
    source: results[0]?.source ?? 'none',
    cached: stale,
    stale,
  };
}

let client: QueryClient;
function setup(tree = <LocationSearch variant="topbar" />) {
  client = new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity, retry: shouldRetryQuery, retryDelay: 0 } },
  });
  render(
    <QueryClientProvider client={client}>
      <LiveRegion>{tree}</LiveRegion>
    </QueryClientProvider>,
  );
  return {
    input: screen.getByRole('combobox', { name: /Location search|Search for a location/i }),
    user: userEvent.setup(),
  };
}

beforeEach(async () => {
  useLocationStore.setState({ selectedLocation: null, recentLocations: [] });
  await useLocationStore.persist.rehydrate();
  search.mockReset();
});
afterEach(() => client?.clear());

it('adds an Explorer selection to recents while leaving the Dashboard selection and toast alone', async () => {
  useLocationStore.getState().selectLocation(colombo);
  const success = vi.spyOn(toast, 'success');
  try {
    const onSelect = vi.fn();
    search.mockResolvedValueOnce(apiResult('Kandy', [kandy]));
    const { user, input } = setup(
      <LocationSearch variant="inline" commitToGlobal={false} onSelect={onSelect} />,
    );
    await user.type(input, 'Kandy');
    await user.click(await screen.findByRole('option'));
    const state = useLocationStore.getState();
    expect(onSelect).toHaveBeenCalledExactlyOnceWith(kandy);
    expect(state.selectedLocation).toEqual(colombo);
    expect(state.recentLocations[0]).toEqual(kandy);
    expect(success).not.toHaveBeenCalled();
  } finally {
    success.mockRestore();
  }
});

it('shows recents and popular destinations on focus, and removes a recent with the keyboard', async () => {
  useLocationStore.getState().selectLocation(kandy);
  const { input, user } = setup();
  expect(input).toHaveAttribute('aria-expanded', 'false');
  await user.tab();
  expect(input).toHaveFocus();
  expect(input).toHaveAttribute('aria-expanded', 'true');
  const list = screen.getByRole('listbox');
  expect(list.id).toBe(input.getAttribute('aria-controls'));
  expect(within(list).getByRole('group', { name: 'Recent' })).toHaveTextContent('Kandy');
  expect(within(list).getByRole('group', { name: 'Popular destinations' })).toHaveTextContent(
    'Colombo',
  );
  await user.tab();
  expect(screen.getByRole('button', { name: 'Clear all' })).toHaveFocus();
  await user.tab();
  expect(screen.getByRole('button', { name: /Remove Kandy/ })).toHaveFocus();
  await user.keyboard('{Enter}');
  expect(useLocationStore.getState().recentLocations).toEqual([]);
  expect(input).toHaveFocus();
});

it('shows loading skeletons and disambiguates London before keyboard selection', async () => {
  let fulfill: (data: ReturnType<typeof apiResult>) => void = () => undefined;
  search.mockReturnValue(
    new Promise((resolve) => {
      fulfill = resolve;
    }),
  );
  const onSelect = vi.fn();
  const { input, user } = setup(<LocationSearch variant="topbar" onSelect={onSelect} />);
  await user.type(input, 'London');
  expect(screen.getByTestId('location-search-skeleton').children).toHaveLength(3);
  expect(screen.getByText('Searching…')).toBeInTheDocument();
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 320));
    fulfill(apiResult('London', londonResults));
  });
  const options = await screen.findAllByRole('option');
  expect(options).toHaveLength(3);
  expect(options[0]).toHaveTextContent('England, United Kingdom');
  expect(options[1]).toHaveTextContent('Ontario, Canada');
  expect(options[2]).toHaveTextContent('Kentucky, United States');
  expect(options[0].querySelector('mark')).toHaveTextContent('London');
  expect(screen.getByText('3 results available')).toBeInTheDocument();
  await user.keyboard('{Enter}');
  expect(input).toHaveAttribute('aria-activedescendant', options[0].id);
  expect(screen.getByText('Select a location')).toBeInTheDocument();
  await user.keyboard('{ArrowDown}{Enter}');
  expect(onSelect).toHaveBeenCalledWith(londonResults[1]);
  expect(useLocationStore.getState().selectedLocation).toEqual(londonResults[1]);
  expect(input).toHaveAttribute('aria-expanded', 'false');
  expect(input).toHaveValue('');
});

it('selects a single result on Enter and closes then clears on successive Escapes', async () => {
  search.mockResolvedValue(apiResult('Colombo', [colombo], true));
  const { input, user } = setup();
  await user.type(input, 'Colombo');
  await screen.findByRole('option');
  expect(screen.getByText('Showing saved results')).toBeVisible();
  await user.keyboard('{Escape}');
  expect(input).toHaveAttribute('aria-expanded', 'false');
  expect(input).toHaveValue('Colombo');
  await user.keyboard('{Escape}');
  expect(input).toHaveValue('');
  await user.type(input, 'Colombo');
  await screen.findByRole('option');
  await user.keyboard('{Enter}');
  expect(useLocationStore.getState().selectedLocation).toEqual(colombo);
});

it('offers an explicit submitted lookup when typeahead has no matches', async () => {
  const rock: Location = {
    ...kandy,
    id: 'rock',
    name: 'Lion Rock',
    source: 'nominatim',
    displayName: 'Lion Rock, Sri Lanka',
  };
  search
    .mockResolvedValueOnce(apiResult('Sigiriya Rock', []))
    .mockResolvedValueOnce(apiResult('Sigiriya Rock', [rock]));
  const { input, user } = setup();
  await user.type(input, 'Sigiriya Rock');
  expect(await screen.findByText('No locations found for "Sigiriya Rock"')).toBeVisible();
  expect(screen.getByText('No results')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Search addresses and landmarks' }));
  const result = await screen.findByRole('option');
  expect(result).toHaveTextContent('Lion Rock');
  expect(within(result).getByText('Landmark / address')).toBeVisible();
  expect(search.mock.calls.map(([, options]) => options?.autocomplete)).toEqual([true, false]);
});

it('retries a network failure and reports the backend coordinate message and rate-limit message', async () => {
  search.mockRejectedValueOnce(
    new ApiError({ code: 'NETWORK_ERROR', message: 'Cannot reach backend' }),
  );
  search.mockRejectedValueOnce(
    new ApiError({ code: 'NETWORK_ERROR', message: 'Cannot reach backend' }),
  );
  search.mockRejectedValueOnce(
    new ApiError({ code: 'NETWORK_ERROR', message: 'Cannot reach backend' }),
  );
  search.mockResolvedValueOnce(apiResult('Colombo', [colombo]));
  search.mockRejectedValueOnce(
    new ApiError(
      {
        code: 'VALIDATION_ERROR',
        message: 'Invalid request',
        details: [{ path: 'q', message: 'Latitude must be between -90 and 90' }],
      },
      400,
    ),
  );
  search.mockRejectedValueOnce(
    new ApiError({ code: 'RATE_LIMITED', message: 'Rate limited' }, 429),
  );
  const { input, user } = setup();
  await user.type(input, 'Colombo');
  await user.click(await screen.findByRole('button', { name: 'Retry' }));
  expect(await screen.findByRole('option')).toHaveTextContent('Colombo');
  await user.clear(input);
  await user.type(input, '95, 200');
  expect(screen.getByText('Looks like coordinates')).toBeVisible();
  expect(
    await screen.findByText('Latitude must be between -90 and 90', { selector: 'p' }),
  ).toBeVisible();
  expect(input).toHaveAttribute('aria-invalid', 'true');
  await user.clear(input);
  await user.type(input, 'Ella');
  expect(
    await screen.findByText('Please wait 15 seconds and try again.', { selector: 'p' }),
  ).toBeVisible();
  expect(screen.getByRole('button', { name: /Retry in \d+s/ })).toBeDisabled();
});

it('uses slash and Ctrl+K shortcuts and lets Tab leave the combobox', async () => {
  const { input, user } = setup(
    <>
      <LocationSearch variant="topbar" />
      <input aria-label="Notes" />
    </>,
  );
  await user.keyboard('/');
  expect(input).toHaveFocus();
  await user.tab();
  const notes = screen.getByRole('textbox', { name: 'Notes' });
  expect(notes).toHaveFocus();
  expect(input).toHaveAttribute('aria-expanded', 'false');
  await user.keyboard('/');
  expect(notes).toHaveValue('/');
  await user.keyboard('{Control>}k{/Control}');
  expect(input).toHaveFocus();
  expect(input).toHaveAttribute('aria-expanded', 'true');
});
