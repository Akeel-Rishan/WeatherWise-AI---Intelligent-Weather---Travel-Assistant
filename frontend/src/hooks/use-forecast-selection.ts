'use client';

import { useState } from 'react';

import type { DailyForecastItem } from '@/types/weather';

type Selection = { locationId: string | null; date: string | null };

export function useForecastSelection(
  locationId: string | null,
  daily: readonly Pick<DailyForecastItem, 'date'>[],
) {
  const [selection, setSelection] = useState<Selection>({ locationId, date: null });
  const stillAvailable = daily.some(({ date }) => date === selection.date);
  const selectedDate =
    locationId === selection.locationId && stillAvailable ? selection.date : null;
  if (selection.locationId !== locationId || selection.date !== selectedDate) {
    setSelection({ locationId, date: null });
  }

  function select(date: string) {
    if (!locationId || !daily.some((day) => day.date === date)) return;
    setSelection((current) => ({ locationId, date: current.date === date ? null : date }));
  }

  function clear() {
    setSelection({ locationId, date: null });
  }

  return { selectedDate, select, clear };
}
