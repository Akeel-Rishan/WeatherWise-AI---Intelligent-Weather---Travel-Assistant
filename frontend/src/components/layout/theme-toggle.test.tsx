import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';

import { ThemeToggle } from '@/components/layout/theme-toggle';

const { setTheme } = vi.hoisted(() => ({ setTheme: vi.fn() }));

vi.mock('next-themes', () => ({ useTheme: () => ({ theme: 'system', setTheme }) }));

test('lists all three theme choices and applies a selection', async () => {
  const user = userEvent.setup();
  render(<ThemeToggle />);

  await user.click(screen.getByRole('button', { name: 'Change theme' }));
  expect(screen.getByRole('menuitemradio', { name: 'Light' })).toBeVisible();
  expect(screen.getByRole('menuitemradio', { name: 'System' })).toBeChecked();
  await user.click(screen.getByRole('menuitemradio', { name: 'Dark' }));
  expect(setTheme).toHaveBeenCalledWith('dark');
});
