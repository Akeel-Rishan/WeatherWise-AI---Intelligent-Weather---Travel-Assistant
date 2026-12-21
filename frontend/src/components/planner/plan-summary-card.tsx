import { ArrowUpRight, ShieldAlert } from 'lucide-react';
import Link from 'next/link';
import { comparisonHref } from '@/lib/compare/search-params';
import { tripLink } from '@/lib/trip/search-params';
import { toComparisonPlace } from '@/lib/compare/presets';
import type { Ref } from 'react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { SavedDataBadge } from '@/components/weather/last-updated';
import { formatDay, formatTimeRange } from '@/lib/planner/format';
import type { ActivityPlan } from '@/types/activities';
import type { Location } from '@/types/location';
import { ScoreGauge, SuitabilityBadge } from './score-gauge';

const hazardNames = {
  thunderstorm: 'Thunderstorms',
  heavyRain: 'Heavy rain',
  strongGusts: 'Strong gusts',
  highUv: 'High UV',
  heat: 'Heat',
  lowVisibility: 'Low visibility',
};
export function PlanSummaryCard({
  plan,
  location,
  headingRef,
  isGlobal,
  onSetGlobal,
  onJump,
}: {
  plan: ActivityPlan;
  location: Location;
  headingRef?: Ref<HTMLHeadingElement>;
  isGlobal: boolean;
  onSetGlobal: () => void;
  onJump?: () => void;
}) {
  const { summary, activity } = plan;
  const best = summary.bestWindow;
  const day = formatDay(plan.relativeLabel, plan.weekday);
  const question =
    'What is the best time for ' +
    activity.label.toLowerCase() +
    ' in ' +
    location.name +
    ' on ' +
    plan.date +
    '?';
  return (
    <section
      role="group"
      aria-label="Plan summary"
      className="grid min-w-0 gap-4 rounded-2xl border bg-card p-4 shadow-xs sm:p-5"
    >
      <div className="flex min-w-0 flex-wrap items-start gap-4">
        <ScoreGauge score={summary.score} label={summary.label} />
        <div className="min-w-0 flex-1 basis-40 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <SuitabilityBadge label={summary.label} />
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  className="min-h-11 rounded-md px-1 text-xs text-content-muted"
                >
                  Confidence: {summary.confidence}
                </button>
              </TooltipTrigger>
              <TooltipContent className="max-w-64">
                Confidence reflects how many forecast readings are available and how far ahead you
                are planning.
              </TooltipContent>
            </Tooltip>
          </div>
          <h2
            ref={headingRef}
            tabIndex={-1}
            className="text-xl font-semibold tracking-tight outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {best ? formatTimeRange(best.start, best.end) : 'No suitable window'}
          </h2>
          <p className="text-sm text-content-muted">
            {activity.label} · {day} · {plan.date}
          </p>
        </div>
        {plan.meta.stale && (
          <SavedDataBadge absolute={new Date(plan.meta.fetchedAt).toLocaleString()} />
        )}
      </div>
      <p className="max-w-prose text-sm leading-relaxed">{summary.headline}</p>
      {summary.horizonNote && <p className="text-xs text-content-muted">{summary.horizonNote}</p>}
      {Object.values(summary.hazards).some(Boolean) && (
        <ul aria-label="Weather hazards" className="flex flex-wrap gap-2">
          {Object.entries(hazardNames)
            .filter(([key]) => summary.hazards[key as keyof typeof hazardNames])
            .map(([key, label]) => (
              <li
                key={key}
                className="inline-flex items-center gap-1.5 rounded-full border bg-danger-surface px-2.5 py-1 text-xs text-danger-text"
              >
                <ShieldAlert aria-hidden="true" className="size-3.5" />
                {label}
              </li>
            ))}
        </ul>
      )}
      {summary.officialWarningsReminder && (
        <p className="rounded-lg border bg-muted px-3 py-2 text-sm font-medium">
          Check official local weather warnings before heading out.
        </p>
      )}
      <p className="text-xs leading-relaxed text-content-muted">{plan.disclaimer}</p>
      <div className="flex flex-wrap gap-2">
        {!best && onJump && (
          <Button type="button" className="min-h-11" onClick={onJump}>
            Jump to best day
          </Button>
        )}
        <Button variant="outline" className="min-h-11" asChild>
          <Link href={'/assistant?q=' + encodeURIComponent(question)}>
            Ask the assistant
            <ArrowUpRight aria-hidden="true" />
          </Link>
        </Button>
        {isGlobal ? (
          <Button variant="ghost" className="min-h-11" asChild>
            <Link href="/">Open dashboard for this place</Link>
          </Button>
        ) : (
          <Button variant="ghost" className="min-h-11" type="button" onClick={onSetGlobal}>
            Set as my location
          </Button>
        )}
        <Button variant="ghost" className="min-h-11 whitespace-normal" asChild>
          <Link
            href={comparisonHref({
              destinations: [toComparisonPlace(location)],
              activity: activity.id,
              startDate: plan.date,
              endDate: plan.date,
              durationHours: activity.durationHours,
            })}
          >
            Compare places for this activity
          </Link>
        </Button>
        <Button variant="ghost" className="min-h-11" asChild>
          <Link href={tripLink(toComparisonPlace(location), activity.id, plan.date)}>
            Plan a trip here
          </Link>
        </Button>
      </div>
    </section>
  );
}
