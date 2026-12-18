import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { usePathname } from 'next/navigation';
import { beforeEach, expect, test, vi } from 'vitest';

import { Sidebar } from '@/components/layout/sidebar';
import { TooltipProvider } from '@/components/ui/tooltip';
import { navigation } from '@/config/navigation';
import { useUiStore } from '@/stores/ui-store';

vi.mock('next/navigation', () => ({ usePathname: vi.fn() }));

beforeEach(() => {
  useUiStore.getState().reset();
  useUiStore.persist.clearStorage();
});

function renderSidebar(pathname: string) {
  vi.mocked(usePathname).mockReturnValue(pathname);
  return render(
    <TooltipProvider>
      <Sidebar />
    </TooltipProvider>,
  );
}

test('shows the primary links and highlights the section containing the current route', () => {
  renderSidebar('/history/today');
  const nav = within(screen.getByRole('navigation', { name: 'Primary' }));

  expect(nav.getAllByRole('link')).toHaveLength(6);
  for (const { href, label } of navigation) {
    const link = nav.getByRole('link', { name: label });
    expect(link).toHaveAttribute('href', href);
    if (href === '/history') {
      expect(link).toHaveAttribute('aria-current', 'page');
    } else {
      expect(link).not.toHaveAttribute('aria-current');
    }
  }
});

test('collapses and expands while keeping the links accessible', async () => {
  const user = userEvent.setup();
  renderSidebar('/');

  expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page');
  await user.click(screen.getByRole('button', { name: 'Collapse sidebar' }));
  expect(useUiStore.getState().sidebarCollapsed).toBe(true);
  expect(screen.getByRole('link', { name: 'Weather Map' })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Expand sidebar' }));
  expect(useUiStore.getState().sidebarCollapsed).toBe(false);
});
