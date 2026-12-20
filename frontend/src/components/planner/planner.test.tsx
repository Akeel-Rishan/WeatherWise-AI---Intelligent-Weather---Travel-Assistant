import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/components/ui/tooltip';
import { popularLocations } from '@/config/popular-locations';
import { buildPlannerParams, parsePlannerParams } from '@/lib/planner/search-params';
import { formatHour, formatTimeRange } from '@/lib/planner/format';
import { activityPlanSchema } from '@/types/activities';
import fixture from '@/test/fixtures/weather/cricket-plan.json';
import { ActivityPicker } from './activity-picker';
import { DayPicker } from './day-picker';
import { BlocksTable } from './blocks-table';
import { PlanSummaryCard } from './plan-summary-card';
import { ScoreExplainer } from './score-explainer';
import { ActivityCard } from '@/components/assistant/cards/activity-card';
import { chatCardSchema } from '@/types/chat';

const plan = activityPlanSchema.parse(fixture);
const location = popularLocations[0];
it('round-trips planner links and safely drops invalid parameters', () => {
  const query = buildPlannerParams({
    location,
    activity: 'cricket',
    date: '2026-12-21',
    durationHours: 3,
  });
  expect(parsePlannerParams(query)).toMatchObject({
    activity: 'cricket',
    date: '2026-12-21',
    durationHours: 3,
    location: { latitude: location.latitude, longitude: location.longitude, name: 'Colombo' },
  });
  expect(
    parsePlannerParams(
      new URLSearchParams('lat=&lon=80&date=2026-02-30&dur=7&activity=bad%20value'),
    ),
  ).toEqual({
    location: null,
    activity: undefined,
    date: undefined,
    durationHours: undefined,
  });
  expect(formatTimeRange('06:00', '08:00')).toBe('6–8 AM');
  expect(formatTimeRange('11:00', '13:00')).toBe('11 AM–1 PM');
  expect(formatHour('24:00')).toBe('12 AM');
});
it('renders catalog radios, seven days, and the best day marker', () => {
  const choose = vi.fn();
  render(
    <>
      <ActivityPicker
        items={[
          {
            id: 'cricket',
            label: 'Cricket',
            iconKey: 'Trophy',
            description: 'Match conditions',
            defaultDurationHours: 3,
            hours: { from: 6, to: 19 },
            daylight: 'required',
          },
        ]}
        onChange={choose}
      />
      <DayPicker outlook={plan.outlook} selected={plan.date} onChange={choose} />
    </>,
  );
  fireEvent.click(screen.getByRole('radio', { name: 'Cricket' }));
  expect(choose).toHaveBeenCalledWith('cricket');
  expect(
    within(screen.getByRole('radiogroup', { name: 'Day' })).getAllByRole('radio'),
  ).toHaveLength(7);
  expect(screen.getByText('Best day')).toBeInTheDocument();
});
it('shows the live plan with accessible score, warnings, blocks, and server rules', () => {
  const warning = {
    ...plan,
    summary: {
      ...plan.summary,
      officialWarningsReminder: true,
      hazards: { ...plan.summary.hazards, thunderstorm: true },
    },
  };
  render(
    <TooltipProvider>
      <PlanSummaryCard plan={warning} location={location} isGlobal onSetGlobal={() => undefined} />
      <BlocksTable blocks={plan.blocks} best={plan.summary.bestWindow} />
      <ScoreExplainer plan={plan} />
    </TooltipProvider>,
  );
  expect(screen.getByRole('img', { name: /Suitability 76 out of 100/ })).toBeInTheDocument();
  expect(
    screen.getByText('Check official local weather warnings before heading out.'),
  ).toBeInTheDocument();
  expect(screen.getByText(plan.disclaimer)).toBeVisible();
  expect(screen.getByRole('link', { name: 'Ask the assistant' })).toHaveAttribute(
    'href',
    expect.stringContaining('2026-12-21'),
  );
  expect(
    screen.getByRole('columnheader', { name: 'Recommendation', hidden: true }),
  ).toBeInTheDocument();
  expect(
    screen.getByText('Rain chance and amount carries the most weight for Cricket.'),
  ).toBeInTheDocument();
});
it('renders a null-safe activity chat card with a reproducible planner link', () => {
  const card = chatCardSchema.parse({
    type: 'activity',
    title: 'Activity suitability',
    unit: 'celsius',
    units: plan.units,
    location: {
      name: { text: 'Colombo', untrusted: true },
      admin1: null,
      country: null,
      countryCode: 'LK',
      latitude: 6.9271,
      longitude: 79.8612,
      timezone: 'Asia/Colombo',
      displayName: { text: 'Colombo', untrusted: true },
    },
    meta: {
      cached: true,
      stale: true,
      timezone: 'Asia/Colombo',
      localDate: plan.date,
      fetchedAt: plan.meta.fetchedAt,
    },
    data: {
      activity: plan.activity,
      date: plan.date,
      score: null,
      bestWindow: null,
      blocks: [
        { time: '06:00-08:00', score: null, label: 'insufficient_data', note: 'Already passed' },
      ],
      disclaimer: plan.disclaimer,
    },
  });
  if (card.type !== 'activity') throw Error('Expected an activity card');
  render(
    <TooltipProvider>
      <ActivityCard card={card} />
    </TooltipProvider>,
  );
  expect(screen.getByText('No suitable window')).toBeInTheDocument();
  expect(screen.getByText('Saved data')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Open in planner' })).toHaveAttribute(
    'href',
    expect.stringContaining('activity=cricket'),
  );
  expect(screen.queryByText(/NaN|undefined/)).not.toBeInTheDocument();
});
