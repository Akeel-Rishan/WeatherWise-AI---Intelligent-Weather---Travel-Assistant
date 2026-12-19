import { act, renderHook } from '@testing-library/react';
import { expect, it } from 'vitest';

import { useForecastSelection } from './use-forecast-selection';

it('toggles a valid day and clears when the location or available dates change', () => {
  const today = { date: '2026-12-19' };
  const tomorrow = { date: '2026-12-20' };
  const initialProps = { id: 'colombo', days: [today, tomorrow] };
  const { result, rerender } = renderHook(({ id, days }) => useForecastSelection(id, days), {
    initialProps,
  });
  expect(result.current.selectedDate).toBeNull();
  act(() => result.current.select(tomorrow.date));
  expect(result.current.selectedDate).toBe(tomorrow.date);
  act(() => result.current.select(tomorrow.date));
  expect(result.current.selectedDate).toBeNull();
  act(() => result.current.select(today.date));
  rerender({ id: 'colombo', days: [tomorrow] });
  expect(result.current.selectedDate).toBeNull();
  rerender(initialProps);
  expect(result.current.selectedDate).toBeNull();
  act(() => result.current.select(tomorrow.date));
  rerender({ id: 'auckland', days: [today, tomorrow] });
  expect(result.current.selectedDate).toBeNull();
  act(() => result.current.select('2026-12-30'));
  expect(result.current.selectedDate).toBeNull();
});
