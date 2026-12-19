import { beforeEach, expect, it } from 'vitest';

import { popularLocations } from '@/config/popular-locations';

import { locationStorageKey, useLocationStore } from './location-store';

const colombo = popularLocations[0];

beforeEach(() => {
  useLocationStore.setState({ selectedLocation: null, recentLocations: [] });
  localStorage.clear();
});

it('rounds both stored coordinates and persists only validated location data', () => {
  const position = {
    ...colombo,
    latitude: 6.927199,
    longitude: 79.8612548,
    accuracy: 33,
    timestamp: 999,
  };
  useLocationStore.getState().selectLocation(position);
  const { selectedLocation, recentLocations } = useLocationStore.getState();
  expect(selectedLocation).toMatchObject({ latitude: 6.9272, longitude: 79.8613 });
  expect(recentLocations).toEqual([selectedLocation]);
  expect(selectedLocation).not.toHaveProperty('accuracy');
  expect(selectedLocation).not.toHaveProperty('timestamp');
  const stored = JSON.parse(localStorage.getItem(locationStorageKey) ?? '{}');
  expect(stored.state).toEqual({ selectedLocation, recentLocations });
});

it('deduplicates by ID or place and keeps only the eight newest locations', () => {
  const { selectLocation } = useLocationStore.getState();
  selectLocation(colombo);
  selectLocation({ ...colombo, latitude: 6 });
  expect(useLocationStore.getState().recentLocations).toHaveLength(1);
  selectLocation(colombo);
  selectLocation({ ...colombo, id: 'api:colombo', name: ' COLOMBO ', latitude: 6.92710001 });
  expect(useLocationStore.getState().recentLocations.map(({ id }) => id)).toEqual(['api:colombo']);
  for (let index = 0; index < 10; index++)
    selectLocation({ ...colombo, id: `city:${index}`, name: `City ${index}` });
  expect(useLocationStore.getState().recentLocations.map(({ name }) => name)).toEqual([
    'City 9',
    'City 8',
    'City 7',
    'City 6',
    'City 5',
    'City 4',
    'City 3',
    'City 2',
  ]);
});

it('removes recents without changing the selection and can clear each independently', () => {
  const { selectLocation, removeRecent, clearSelectedLocation, clearRecents } =
    useLocationStore.getState();
  selectLocation(colombo);
  selectLocation(popularLocations[1]);
  removeRecent(colombo.id);
  expect(useLocationStore.getState().recentLocations).toEqual([popularLocations[1]]);
  clearRecents();
  expect(useLocationStore.getState()).toMatchObject({
    selectedLocation: popularLocations[1],
    recentLocations: [],
  });
  clearSelectedLocation();
  expect(useLocationStore.getState().selectedLocation).toBeNull();
});

it('hydrates valid stored locations and recovers from damaged storage', async () => {
  localStorage.setItem(
    locationStorageKey,
    JSON.stringify({
      state: { selectedLocation: colombo, recentLocations: [colombo] },
      version: 0,
    }),
  );
  await useLocationStore.persist.rehydrate();
  expect(useLocationStore.persist.hasHydrated()).toBe(true);
  expect(useLocationStore.getState().selectedLocation).toEqual(colombo);
  useLocationStore.setState({ selectedLocation: null, recentLocations: [] });
  localStorage.setItem(locationStorageKey, 'invalid-json');
  await useLocationStore.persist.rehydrate();
  expect(useLocationStore.persist.hasHydrated()).toBe(true);
  expect(useLocationStore.getState().selectedLocation).toBeNull();
});
