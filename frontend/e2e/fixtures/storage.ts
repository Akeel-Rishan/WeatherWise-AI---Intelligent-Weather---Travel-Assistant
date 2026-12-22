import type { Page } from '@playwright/test';
import { locationStorageKey, useLocationStore } from '@/stores/location-store';
import { useSettingsStore } from '@/stores/settings-store';
import type { Location } from '@/types/location';

export async function seedStorage(page: Page, place?: Location) {
  const settings = useSettingsStore.persist.getOptions();
  if (!settings.name) throw new Error('Settings persistence has no storage key.');
  await page.addInitScript(
    ({ locationKey, locationVersion, settingsKey, settingsVersion, place }) => {
      if (localStorage.getItem(settingsKey) === null) {
        localStorage.setItem(
          settingsKey,
          JSON.stringify({
            state: { temperatureUnit: 'celsius', weatherEffects: 'off', singleKeyShortcuts: true },
            version: settingsVersion,
          }),
        );
      }
      if (place && localStorage.getItem(locationKey) === null) {
        localStorage.setItem(
          locationKey,
          JSON.stringify({
            state: { selectedLocation: place, recentLocations: [place] },
            version: locationVersion,
          }),
        );
      }
    },
    {
      locationKey: locationStorageKey,
      locationVersion: useLocationStore.persist.getOptions().version ?? 0,
      settingsKey: settings.name,
      settingsVersion: settings.version ?? 0,
      place,
    },
  );
}
