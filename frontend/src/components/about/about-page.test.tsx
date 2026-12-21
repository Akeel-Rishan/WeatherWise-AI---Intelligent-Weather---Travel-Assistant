import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import AboutPage from '@/app/(app)/about/page';
import { ABOUT_SECTIONS, DEVELOPER, PM_ACCELERATOR, PRODUCT } from '@/content/about';
import { PartnerCard } from './partner-card';
import { AboutWarning } from './about-warning';
import { PageToc } from './page-toc';

const { health, ai, online } = vi.hoisted(() => ({
  health: vi.fn(),
  ai: vi.fn(),
  online: vi.fn(),
}));
vi.mock('@/hooks/use-backend-health', () => ({ useBackendHealth: health }));
vi.mock('@/hooks/use-ai-status', () => ({ useAiStatus: ai }));
vi.mock('@/hooks/use-online-status', () => ({ useOnlineStatus: online }));

beforeEach(() => {
  health.mockReset().mockReturnValue({ isPending: false, isError: false });
  ai.mockReset().mockReturnValue({ isPending: false, isError: false, data: { available: true } });
  online.mockReset().mockReturnValue(true);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  window.history.replaceState(null, '', '/');
});

it('renders the About document, ordered headings, named sections, and safe links', () => {
  const { container } = render(<AboutPage />);
  const headings = screen.getAllByRole('heading');
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  expect(headings[0]).toHaveTextContent(PRODUCT.name);
  let previous = 1;
  for (const heading of headings) {
    const level = Number(heading.tagName[1]);
    expect(level).toBeLessThanOrEqual(previous + 1);
    previous = level;
  }
  for (const item of ABOUT_SECTIONS)
    expect(screen.getByRole('region', { name: item.title })).toHaveAttribute('id', item.id);
  for (const link of container.querySelectorAll('a[target="_blank"]')) {
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(link).toHaveAccessibleName(/opens in a new tab/);
  }
  expect(screen.getByRole('heading', { name: DEVELOPER.fullName })).toBeVisible();
  expect(screen.getByText(DEVELOPER.university)).toBeVisible();
  expect(screen.getByText(DEVELOPER.programme)).toBeVisible();
  expect(screen.getByRole('link', { name: /GitHub profile for Akeel-Rishan/ })).toHaveAttribute(
    'href',
    DEVELOPER.github.url,
  );
  expect(screen.getByRole('link', { name: /Source: PM Accelerator/ })).toHaveAttribute(
    'href',
    PM_ACCELERATOR.linkedinUrl,
  );
  expect(screen.getByText(PM_ACCELERATOR.description)).toBeVisible();
  expect(screen.getAllByText('Weather data by Open-Meteo.com')).toHaveLength(2);
  expect(screen.getAllByText('© OpenStreetMap contributors')).toHaveLength(2);
  expect(screen.getByRole('link', { name: /CC BY 4.0/ })).toHaveAttribute(
    'href',
    'https://creativecommons.org/licenses/by/4.0/',
  );
  expect(screen.getByRole('link', { name: /ODbL/ })).toHaveAttribute(
    'href',
    'https://www.openstreetmap.org/copyright',
  );
});

it('renders partner paragraphs literally and confines the sentinel notice to development', () => {
  const content = {
    ...PM_ACCELERATOR,
    description: 'An official paragraph.\n\n<img src=x onerror=alert(1)>',
  };
  const { container, rerender } = render(<PartnerCard partner={content} />);
  expect(screen.getByText('An official paragraph.')).toBeVisible();
  expect(screen.getByText('<img src=x onerror=alert(1)>')).toBeVisible();
  expect(container.querySelector('img')).toBeNull();
  const pending = { description: '[[FILL: Partner description]]' };
  vi.stubEnv('NODE_ENV', 'development');
  rerender(<AboutWarning content={pending} />);
  expect(screen.getByText('Partner description')).toBeVisible();
  vi.stubEnv('NODE_ENV', 'production');
  rerender(
    <>
      <AboutWarning content={pending} />
      <PartnerCard partner={{ ...content, ...pending }} />
    </>,
  );
  expect(screen.queryByText(/FILL|content needs attention/)).toBeNull();
});

it('keeps anchor navigation available without IntersectionObserver and highlights the current hash', () => {
  vi.stubGlobal('IntersectionObserver', undefined);
  render(<PageToc sections={ABOUT_SECTIONS} />);
  const toc = within(screen.getByRole('navigation', { name: 'On this page', hidden: true }));
  const anchors = toc.getAllByRole('link', { hidden: true });
  expect(anchors.map((link) => link.getAttribute('href'))).toEqual(
    ABOUT_SECTIONS.map(({ id }) => '#' + id),
  );
  act(() => {
    window.location.hash = '#privacy';
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  });
  expect(toc.getByText('Privacy and data').closest('a')).toHaveAttribute(
    'aria-current',
    'location',
  );
});

it.each([
  [true, false, false, true, 'Connected', 'Available'],
  [true, false, false, false, 'Connected', 'Fallback only'],
  [true, false, true, false, 'Connected', 'Fallback only'],
  [true, true, false, true, 'Unreachable', 'Fallback only'],
  [false, false, false, false, 'Offline', 'Offline'],
] as const)(
  'reports system status without hiding the page (%s %s %s %s)',
  (connected, healthError, aiError, available, apiState, aiState) => {
    online.mockReturnValue(connected);
    health.mockReturnValue({ isPending: false, isError: healthError });
    ai.mockReturnValue({ isPending: false, isError: aiError, data: { available } });
    render(<AboutPage />);
    const status = within(screen.getByRole('region', { name: 'System status' }));
    expect(status.getAllByText(apiState).length).toBeGreaterThan(0);
    expect(status.getAllByText(aiState).length).toBeGreaterThan(0);
    expect(status.getByText(PRODUCT.version)).toBeVisible();
    expect(screen.getByRole('heading', { name: PRODUCT.name })).toBeVisible();
  },
);

it('shows the About content while status checks are pending or fail to render', () => {
  health.mockReturnValue({ isPending: true, isError: false });
  ai.mockReturnValue({ isPending: true, isError: false });
  const client = new QueryClient();
  const { rerender } = render(
    <QueryClientProvider client={client}>
      <AboutPage />
    </QueryClientProvider>,
  );
  expect(screen.getAllByText('Checking')).toHaveLength(2);
  const quiet = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  health.mockImplementation(() => {
    throw new Error('test status component failure');
  });
  rerender(
    <QueryClientProvider client={client}>
      <AboutPage />
    </QueryClientProvider>,
  );
  expect(screen.getByRole('button', { name: 'Reload this section' })).toBeVisible();
  expect(screen.getByRole('heading', { name: PRODUCT.name })).toBeVisible();
  quiet.mockRestore();
});
