'use client';

import { toast } from 'sonner';
import { ActivityCard } from '@/components/assistant/cards/activity-card';
import { ErrorState } from '@/components/feedback/error-state';
import { popularLocations } from '@/config/popular-locations';
import fixture from '@/test/fixtures/weather/cricket-plan.json';
import { activityPlanSchema } from '@/types/activities';
import { ApiError } from '@/types/api';
import { chatCardSchema } from '@/types/chat';
import { BlocksTable } from './blocks-table';
import { HourlyScoreChart } from './hourly-score-chart';
import { PlannerEmptyState } from './planner-empty-state';
import { PlannerSkeleton } from './planner-skeleton';
import { PlanSummaryCard } from './plan-summary-card';

const plan = activityPlanSchema.parse(fixture);
const location = popularLocations[0];
const missing = {
  ...plan,
  summary: {
    ...plan.summary,
    score: null,
    label: 'insufficient_data' as const,
    bestWindow: null,
    headline: 'Not enough data.',
    noWindowReason: 'Not enough data',
  },
  blocks: plan.blocks.map((block) => ({
    ...block,
    score: null,
    label: 'insufficient_data' as const,
    labelText: 'Not enough data',
  })),
  hours: plan.hours.map((hour) => ({ ...hour, score: null, feelsLike: null, rainChance: null })),
  meta: { ...plan.meta, stale: true },
};
const placeName = { text: location.name, untrusted: true };
const chat = chatCardSchema.parse({
  type: 'activity',
  title: 'Activity suitability',
  unit: plan.unit,
  units: plan.units,
  location: { ...location, name: placeName, displayName: placeName, admin1: null, country: null },
  meta: { ...plan.meta, timezone: plan.location.timezone },
  data: {
    activity: plan.activity,
    date: plan.date,
    score: plan.summary.score,
    label: plan.summary.label,
    bestWindow: plan.summary.bestWindow && {
      ...plan.summary.bestWindow,
      reasons: plan.summary.bestWindow.reasons.map((reason) => reason.text),
    },
    hazards: plan.summary.hazards,
    disclaimer: plan.disclaimer,
    blocks: plan.blocks.map((block) => ({
      time: block.start + '-' + block.end,
      score: block.score,
      label: block.label,
      note: block.ineligibleReason ?? block.reasons[0]?.text ?? null,
    })),
  },
});

export function PlannerPlayground() {
  const retry = () => toast.info('Retry requested');
  return (
    <section className="grid min-w-0 gap-4" aria-labelledby="playground-activities">
      <h2 id="playground-activities" className="text-lg font-semibold">
        Activity Planner
      </h2>
      <PlannerEmptyState location={false} activity={false} />
      <PlannerSkeleton />
      <ErrorState
        variant="compact"
        error={new ApiError({ code: 'UPSTREAM_ERROR', message: 'Forecast unavailable' }, 502)}
        onRetry={retry}
      />
      <PlanSummaryCard plan={plan} location={location} isGlobal onSetGlobal={() => undefined} />
      <PlanSummaryCard
        plan={missing}
        location={location}
        isGlobal
        onSetGlobal={() => undefined}
        onJump={retry}
      />
      <BlocksTable blocks={missing.blocks} best={null} />
      <HourlyScoreChart plan={missing} />
      {chat.type === 'activity' && <ActivityCard card={chat} />}
    </section>
  );
}
