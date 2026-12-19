import { expect, it, vi } from 'vitest';

import { useSettingsStore } from '@/stores/settings-store';

import { getDefaultUnit } from './default-unit';

it.each([
  ['en-US', 'fahrenheit'],
  ['en-LR', 'fahrenheit'],
  ['my-MM', 'fahrenheit'],
  ['en-LK', 'celsius'],
  ['en-GB', 'celsius'],
  ['de-DE', 'celsius'],
  ['en', 'celsius'],
  [undefined, 'celsius'],
  ['invalid_locale', 'celsius'],
] as const)('chooses the first-visit default for %s', (locale, unit) => {
  expect(getDefaultUnit(locale)).toBe(unit);
});

it('uses the first locale on hydration and respects a stored explicit choice', async () => {
  const language = vi.spyOn(navigator, 'language', 'get').mockReturnValue('en-US');
  try {
    useSettingsStore.persist.clearStorage();
    await useSettingsStore.persist.rehydrate();
    expect(useSettingsStore.getState().temperatureUnit).toBe('fahrenheit');
    useSettingsStore.getState().setTemperatureUnit('celsius');
    await useSettingsStore.persist.rehydrate();
    expect(useSettingsStore.getState().temperatureUnit).toBe('celsius');
  } finally {
    language.mockRestore();
    useSettingsStore.persist.clearStorage();
  }
});
