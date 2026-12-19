import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { colomboWeather, nullForecast } from '@/test/fixtures/weather/fixtures';

import { HourlyTimeline } from './hourly-timeline';

function renderTimeline(hourly = colomboWeather.hourly) {
  return render(
    <HourlyTimeline
      hourly={hourly}
      unit="°C"
      date={null}
      timeZone="Asia/Colombo"
      onRetry={vi.fn()}
      onClear={vi.fn()}
    />,
  );
}

it('renders the current hour, midnight, night tint and accessible values', () => {
  renderTimeline();
  const region = screen.getByRole('region', { name: 'Next 24 hours' });
  const items = within(region).getAllByRole('listitem');
  expect(items).toHaveLength(24);
  expect(items[0]).toHaveTextContent('Now');
  expect(items[0]).toHaveAccessibleName(/Now, 28 degrees, overcast, 34 percent chance of rain/i);
  expect(within(region).getByText('Sun 20 Dec')).toHaveAttribute('data-midnight');
  expect(region.querySelector('[data-night="true"]')).toBeInTheDocument();
  expect(items[0]).not.toHaveAttribute('tabindex');
});

it('renders missing rain as a dash and supports keyboard scrolling and disabled edge buttons', async () => {
  renderTimeline(nullForecast.hourly);
  await act(async () => {
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  });
  const region = screen.getByRole('region', { name: 'Next 24 hours' });
  expect(within(region).getAllByRole('listitem')[0]).toHaveAccessibleName(
    /rain chance unavailable/,
  );
  expect(within(within(region).getAllByRole('listitem')[0]).getAllByText('—')).toHaveLength(2);
  const scrollBy = vi.fn();
  Object.defineProperties(region, {
    scrollWidth: { value: 1200 },
    clientWidth: { value: 300 },
    scrollBy: { value: scrollBy },
  });
  fireEvent.scroll(region);
  expect(screen.getByRole('button', { name: 'Scroll back' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Scroll forward' })).toBeEnabled();
  fireEvent.keyDown(region, { key: 'ArrowRight' });
  expect(scrollBy).toHaveBeenCalledWith({ left: 440, behavior: 'instant' });
  region.scrollLeft = 900;
  fireEvent.scroll(region);
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Scroll forward' })).toBeDisabled(),
  );
  expect(screen.getByRole('button', { name: 'Scroll back' })).toBeEnabled();
});
