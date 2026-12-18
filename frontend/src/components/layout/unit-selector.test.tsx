import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, test } from 'vitest';

import { UnitSelector } from '@/components/layout/unit-selector';
import { useSettingsStore } from '@/stores/settings-store';

beforeEach(() => {
  useSettingsStore.getState().reset();
  useSettingsStore.persist.clearStorage();
});

test('defaults to Celsius and updates the settings store when Fahrenheit is selected', async () => {
  const user = userEvent.setup();
  render(<UnitSelector />);
  const group = within(screen.getByRole('radiogroup', { name: 'Temperature unit' }));
  const celsius = group.getByRole('radio', { name: 'Celsius (°C)' });
  const fahrenheit = group.getByRole('radio', { name: 'Fahrenheit (°F)' });

  expect(celsius).toBeChecked();
  expect(useSettingsStore.getState().temperatureUnit).toBe('celsius');
  await user.click(fahrenheit);
  expect(fahrenheit).toBeChecked();
  expect(useSettingsStore.getState().temperatureUnit).toBe('fahrenheit');
});
