import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, test } from 'vitest';

import { UnitSelector } from '@/components/layout/unit-selector';
import { useSettingsStore } from '@/stores/settings-store';

beforeEach(async () => {
  useSettingsStore.persist.clearStorage();
  useSettingsStore.getState().setTemperatureUnit('celsius');
  await useSettingsStore.persist.rehydrate();
});

test('defaults to Celsius and updates the settings store when Fahrenheit is selected', async () => {
  const user = userEvent.setup();
  render(<UnitSelector />);
  const group = within(screen.getByRole('radiogroup', { name: 'Temperature unit' }));
  const celsius = group.getByRole('radio', { name: 'Celsius' });
  const fahrenheit = group.getByRole('radio', { name: 'Fahrenheit' });

  expect(celsius).toBeChecked();
  expect(useSettingsStore.getState().temperatureUnit).toBe('celsius');
  celsius.focus();
  await user.keyboard('{ArrowRight}');
  expect(fahrenheit).toHaveFocus();
  await user.keyboard(' ');
  expect(fahrenheit).toBeChecked();
  expect(useSettingsStore.getState().temperatureUnit).toBe('fahrenheit');
});
