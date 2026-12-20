'use client';
import { useState } from 'react';
import { TripCard } from '@/components/assistant/cards/trip-card';
import { Button } from '@/components/ui/button';
import { ErrorState } from '@/components/feedback/error-state';
import { SavedDataBadge } from '@/components/weather/last-updated';
import { ellaAi, ellaTemplate, ellaTrip, ellaTripCard } from '@/test/fixtures/trip/fixtures';
import { ApiError } from '@/types/api';
import { DayPlanTable } from './day-plan-table';
import { PackingChecklist } from './packing-checklist';
import { TripAdvice } from './trip-advice';
import { TripOverviewCard } from './trip-overview-card';
import { TripSkeleton } from './trip-skeleton';
const states = [
  'Empty',
  'Skeleton',
  'Weather error',
  'Offline',
  'Stale',
  'AI overview',
  'Auto summary',
  'Overview error',
  'Carry light and travel days',
  'Passed and indoor-heavy',
  'Chat card',
] as const;
export function TripPlayground() {
  const [state, setState] = useState<(typeof states)[number]>('Empty');
  const failed = new ApiError({ code: 'NETWORK_ERROR', message: 'Forecast request failed' });
  const plan =
    state === 'Passed and indoor-heavy'
      ? {
          ...ellaTrip,
          days: ellaTrip.days.map((day, index) => ({
            ...day,
            slots: {
              ...day.slots,
              morning:
                index === 0
                  ? {
                      ...day.slots.morning,
                      mode: 'passed' as const,
                      travelNote: null,
                      reasons: ['Already passed'],
                    }
                  : { ...day.slots.morning, mode: 'indoor' as const, suggestions: [] },
            },
          })),
        }
      : ellaTrip;
  return (
    <section aria-label="Trip planner states" className="grid gap-4">
      <h2 className="text-lg font-semibold">Trip planner states</h2>
      <div className="flex flex-wrap gap-2">
        {states.map((value) => (
          <Button
            key={value}
            variant={state === value ? 'default' : 'outline'}
            onClick={() => setState(value)}
          >
            {value}
          </Button>
        ))}
      </div>
      {state === 'Empty' ? (
        <p>Choose a destination to see a weather-aware itinerary and packing checklist.</p>
      ) : state === 'Offline' ? (
        <p>Trip planning will be available when you’re back online.</p>
      ) : state === 'Weather error' ? (
        <ErrorState error={failed} variant="card" onRetry={() => setState('Skeleton')} />
      ) : state === 'Skeleton' ? (
        <TripSkeleton />
      ) : state === 'Chat card' ? (
        <TripCard card={ellaTripCard} />
      ) : (
        <>
          {state === 'Stale' && <SavedDataBadge absolute="the latest available forecast update" />}
          <TripOverviewCard
            online
            data={
              state === 'Overview error'
                ? undefined
                : state === 'Auto summary'
                  ? ellaTemplate
                  : ellaAi
            }
            error={state === 'Overview error' ? failed : null}
            onRetry={() => setState('Auto summary')}
          />
          <DayPlanTable plan={plan} />
          <PackingChecklist plan={plan} />
          <TripAdvice plan={plan} />
        </>
      )}
    </section>
  );
}
