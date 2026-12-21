import { fireEvent, render, screen } from '@testing-library/react';
import { TooltipProvider } from '@/components/ui/tooltip';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { SettingsMenu } from '@/components/layout/settings-menu';
import { RouteFocus } from '@/components/layout/route-focus';
import { KeyboardShortcutsDialog } from '@/components/layout/keyboard-shortcuts-dialog';
import { WeatherEffects } from '@/components/weather/weather-effects';
import { getPlaybackState, getWeatherEffect, getWeatherParticles } from '@/lib/weather-fx';
import { getGlobalShortcut, shortcuts } from '@/lib/shortcuts';
import { useSettingsStore } from '@/stores/settings-store';

const route = vi.hoisted(() => ({ path: '/' }));
vi.mock('next/navigation', () => ({ usePathname: () => route.path }));
const matcher = { rules: { 'color-contrast': { enabled: false } } };

beforeEach(() => {
  route.path = '/';
  useSettingsStore.setState({
    temperatureUnit: 'celsius',
    singleKeyShortcuts: true,
    weatherEffects: 'auto',
  });
});
afterEach(() => {
  localStorage.removeItem('weatherwise-settings');
  vi.unstubAllGlobals();
});

it('focuses only on pathname changes and preserves focus already inside main', () => {
  function Example() {
    return (
      <main id="main-content">
        <h1>Page title</h1>
        <button>Keep focus</button>
        <RouteFocus />
      </main>
    );
  }
  const view = render(<Example />);
  const title = screen.getByRole('heading', { name: 'Page title' });
  expect(title).not.toHaveFocus();
  view.rerender(<Example />);
  expect(title).not.toHaveFocus();
  const frames: FrameRequestCallback[] = [];
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => frames.push(callback));
  route.path = '/history';
  view.rerender(<Example />);
  frames.shift()?.(0);
  expect(title).toHaveFocus();
  const button = screen.getByRole('button', { name: 'Keep focus' });
  button.focus();
  route.path = '/about';
  view.rerender(<Example />);
  frames.shift()?.(0);
  expect(button).toHaveFocus();
});

it('guards global shortcuts and retains modified search when slash is disabled', () => {
  expect(getGlobalShortcut(new KeyboardEvent('keydown', { key: '/' }), true)?.id).toBe(
    'search-slash',
  );
  expect(getGlobalShortcut(new KeyboardEvent('keydown', { key: '/' }), false)).toBeUndefined();
  expect(
    getGlobalShortcut(new KeyboardEvent('keydown', { key: 'k', metaKey: true }), false)?.id,
  ).toBe('search-command');
  expect(
    getGlobalShortcut(new KeyboardEvent('keydown', { key: '/', isComposing: true }), true),
  ).toBeUndefined();
  const input = document.createElement('input');
  input.addEventListener('keydown', (event) =>
    expect(getGlobalShortcut(event, true)).toBeUndefined(),
  );
  fireEvent.keyDown(input, { key: '/' });
});

it('migrates the earlier local unit and persists both preferences', async () => {
  localStorage.setItem(
    'weatherwise-settings',
    JSON.stringify({ state: { temperatureUnit: 'fahrenheit' }, version: 0 }),
  );
  await useSettingsStore.persist.rehydrate();
  expect(useSettingsStore.getState()).toMatchObject({
    temperatureUnit: 'fahrenheit',
    singleKeyShortcuts: true,
    weatherEffects: 'auto',
  });
  useSettingsStore.getState().setSingleKeyShortcuts(false);
  useSettingsStore.getState().setWeatherEffects('off');
  await useSettingsStore.persist.rehydrate();
  expect(useSettingsStore.getState()).toMatchObject({
    temperatureUnit: 'fahrenheit',
    singleKeyShortcuts: false,
    weatherEffects: 'off',
  });
});

it('checks the settings trigger and keyboard dialog with axe', async () => {
  const menu = render(<SettingsMenu />);
  expect(screen.getByRole('button', { name: 'Settings' })).toBeVisible();
  expect((await axe(menu.container, matcher)).violations).toEqual([]);
  menu.unmount();
  const close = vi.fn();
  render(<KeyboardShortcutsDialog open onOpenChange={close} trigger={{ current: null }} />);
  const dialog = screen.getByRole('dialog', { name: 'Keyboard shortcuts' });
  for (const shortcut of shortcuts)
    expect(
      screen.getAllByText(shortcut.description, { exact: true, selector: 'li' }).length,
    ).toBeGreaterThan(0);
  expect((await axe(dialog, matcher)).violations).toEqual([]);
  fireEvent.keyDown(dialog, { key: 'Escape' });
  expect(close).toHaveBeenCalledWith(false);
});

it.each([
  ['clear', true, 'clear-day', 'clear-day', 1],
  ['clear', false, 'clear-night', 'clear-night', 1],
  ['cloudy', true, 'partly-cloudy-day', 'cloudy', 1],
  ['cloudy', false, 'partly-cloudy-night', 'cloudy', 1],
  ['cloudy', true, 'cloudy', 'cloudy', 1],
  ['fog', true, 'fog', 'fog', 1],
  ['drizzle', true, 'drizzle', 'rain', 1],
  ['rain', true, 'rain', 'rain', 2],
  ['rain', true, 'heavy-rain', 'rain', 3],
  ['rain', true, 'freezing-rain', 'cloudy', 1],
  ['snow', false, 'sleet', 'cloudy', 1],
  ['snow', true, 'snow', 'snow', 2],
  ['snow', true, 'heavy-snow', 'snow', 3],
  ['thunderstorm', false, 'thunderstorm', 'storm', 3],
  ['thunderstorm', false, 'thunderstorm-hail', 'storm', 3],
  ['unknown', false, 'unknown', 'cloudy', 1],
] as const)('maps %s with day %s and icon %s', (category, isDay, icon, kind, intensity) => {
  expect(getWeatherEffect({ category, isDay, icon })).toEqual({ kind, intensity });
});

it('pauses for visibility and user preference and always respects reduced motion', () => {
  const active = {
    preference: 'auto',
    reducedMotion: false,
    saveData: false,
    visible: true,
    intersecting: true,
    userPaused: false,
  } as const;
  expect(getPlaybackState(active)).toBe('playing');
  expect(getPlaybackState({ ...active, visible: false })).toBe('paused');
  expect(getPlaybackState({ ...active, intersecting: false })).toBe('paused');
  expect(getPlaybackState({ ...active, userPaused: true })).toBe('paused');
  expect(getPlaybackState({ ...active, saveData: true })).toBe('static');
  expect(getPlaybackState({ ...active, preference: 'on', saveData: true })).toBe('playing');
  expect(getPlaybackState({ ...active, preference: 'on', reducedMotion: true })).toBe('static');
});

it('renders deterministic and decorative particles within the storm budget', () => {
  const effect = { kind: 'storm', intensity: 3 } as const;
  expect(getWeatherParticles(effect)).toEqual(getWeatherParticles(effect));
  vi.stubGlobal('matchMedia', () => ({
    matches: true,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  const { container } = render(
    <TooltipProvider>
      <WeatherEffects effect={effect} />
    </TooltipProvider>,
  );
  const layer = container.querySelector('[data-weather-fx]');
  expect(layer).toHaveAttribute('aria-hidden', 'true');
  expect(layer).toHaveAttribute('data-playing', 'static');
  expect(layer?.querySelectorAll('.weather-fx-particle, .weather-fx-storm-glow')).toHaveLength(24);
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});
