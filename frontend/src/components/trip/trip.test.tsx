import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, expect, it } from 'vitest';
import { ellaTrip } from '@/test/fixtures/trip/fixtures';
import { emptyPacking, packingStorageKey, usePackingStore } from '@/stores/packing-store';
import {
  packingSignature,
  parseTripParams,
  tripHref,
  tripDefaults,
} from '@/lib/trip/search-params';
import { formatPackingText } from '@/lib/trip/format';
import { DayPlanTable } from './day-plan-table';
import { PackingChecklist } from './packing-checklist';

beforeEach(() => {
  localStorage.clear();
  usePackingStore.setState({ plans: [] });
});
it('round-trips Unicode names, strips invalid input and rounds coordinates', () => {
  const href = tripHref({
    ...tripDefaults,
    destination: { latitude: 6.123456, longitude: 81.123456, name: 'Élla, Sri Lanka 🌿' },
    tripType: 'hiking_trip',
    startDate: '2026-12-20',
    days: 2,
    includeTravelDays: true,
  });
  expect(parseTripParams(new URL(href, 'http://localhost').searchParams)).toMatchObject({
    destination: { name: 'Élla, Sri Lanka 🌿', latitude: 6.1235, longitude: 81.1235 },
    tripType: 'hiking_trip',
    days: 2,
    includeTravelDays: true,
  });
  expect(
    parseTripParams(
      new URLSearchParams(
        'd=91,80,invalid,,,&type=none&days=8&act=hiking,cycling,cricket,picnic,running&pref=carry_light,bad&start=2026-02-29',
      ),
    ),
  ).toMatchObject({
    destination: null,
    tripType: 'sightseeing',
    days: 3,
    activities: ['hiking', 'cycling', 'cricket', 'picnic'],
    preferences: ['carry_light'],
  });
});
it('uses a unit-independent checklist key and validates persisted entries with a 20-plan limit', async () => {
  const key = packingSignature(ellaTrip);
  expect(key).toBe(packingSignature({ ...ellaTrip, unit: 'fahrenheit' }));
  expect(key).not.toBe(
    packingSignature({ ...ellaTrip, rules: { ...ellaTrip.rules, tripRulesVersion: '2' } }),
  );
  for (let i = 0; i < 21; i++) usePackingStore.getState().toggle('trip' + i, 'umbrella');
  expect(usePackingStore.getState().plans).toHaveLength(20);
  expect(usePackingStore.getState().plans.at(-1)?.key).toBe('trip1');
  expect(JSON.parse(localStorage.getItem(packingStorageKey) ?? '')).toMatchObject({ version: 1 });
  localStorage.setItem(
    packingStorageKey,
    JSON.stringify({ version: 1, state: { plans: [{ key: 'invalid' }] } }),
  );
  await usePackingStore.persist.rehydrate();
  expect(usePackingStore.getState().plans).toEqual([]);
  localStorage.setItem(packingStorageKey, '{broken');
  await usePackingStore.persist.rehydrate();
  expect(usePackingStore.persist.hasHydrated()).toBe(true);
  expect(usePackingStore.getState().plans).toEqual([]);
  const text = formatPackingText(ellaTrip, {
    ...emptyPacking,
    checked: [ellaTrip.packing.groups[0].items[0].id],
  });
  expect(text).toContain('☑ ');
  expect(text).toContain('(essential)');
});
it('renders table, mode labels and printable literal custom items and restores ticks', async () => {
  await usePackingStore.persist.rehydrate();
  const { unmount } = render(
    <>
      <DayPlanTable plan={ellaTrip} />
      <PackingChecklist plan={ellaTrip} />
    </>,
  );
  const table = screen.getByRole('table', { name: 'Day plan' });
  expect(within(table).getByText(/specific attractions/i)).toBeInTheDocument();
  expect(within(table).getAllByText('Travel').length).toBeGreaterThan(0);
  const checklist = screen.getByRole('region', { name: 'Packing checklist' });
  const first = within(checklist).getAllByRole('checkbox')[0];
  fireEvent.click(first);
  expect(within(checklist).getByRole('progressbar')).toHaveValue(1);
  const html = '<img src=x onerror=alert(1)>';
  fireEvent.change(within(checklist).getByLabelText('Custom item'), { target: { value: html } });
  fireEvent.click(within(checklist).getByRole('button', { name: 'Add item' }));
  expect(within(checklist).getByText(html)).toBeInTheDocument();
  expect(checklist.querySelector('img')).toBeNull();
  const packed = localStorage.getItem(packingStorageKey);
  unmount();
  usePackingStore.setState({ plans: [] });
  if (packed) localStorage.setItem(packingStorageKey, packed);
  await act(async () => usePackingStore.persist.rehydrate());
  render(<PackingChecklist plan={ellaTrip} />);
  expect(screen.getAllByRole('checkbox')[0]).toBeChecked();
  fireEvent.click(screen.getByRole('button', { name: 'Reset ticks' }));
  expect(screen.getAllByRole('checkbox')[0]).not.toBeChecked();
});
