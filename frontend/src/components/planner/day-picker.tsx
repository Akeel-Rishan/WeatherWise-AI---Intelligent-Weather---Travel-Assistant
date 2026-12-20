import { SkeletonBlock } from '@/components/ui/skeleton';
import { formatDay } from '@/lib/planner/format';
import { suitability } from '@/lib/planner/labels';
import { cn } from '@/lib/utils';
import type { ActivityPlan } from '@/types/activities';

export function bestDay(outlook: ActivityPlan['outlook']) {
  return outlook?.reduce<NonNullable<ActivityPlan['outlook']>[number] | undefined>(
    (best, day) =>
      day.bestScore !== null && (best?.bestScore == null || day.bestScore > best.bestScore)
        ? day
        : best,
    undefined,
  );
}
export function DayPicker({
  outlook,
  selected,
  onChange,
}: {
  outlook?: ActivityPlan['outlook'];
  selected?: string;
  onChange: (date: string) => void;
}) {
  const best = bestDay(outlook);
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-sm font-semibold">Day</legend>
      <div
        role="radiogroup"
        aria-label="Day"
        className="relative flex min-w-0 snap-x gap-2 overflow-x-auto p-1"
      >
        {!outlook
          ? Array.from({ length: 7 }, (_, i) => (
              <SkeletonBlock key={i} className="h-18 w-28 shrink-0 rounded-lg" />
            ))
          : outlook.map((day) => {
              const band = suitability[day.bestLabel];
              const Icon = band.icon;
              return (
                <label
                  key={day.date}
                  className={cn(
                    'grid min-h-18 min-w-28 shrink-0 cursor-pointer snap-start content-start gap-1 rounded-xl border px-2.5 py-2 text-sm focus-within:ring-2 focus-within:ring-ring',
                    selected === day.date ? 'border-primary bg-accent' : 'bg-card hover:bg-muted',
                  )}
                >
                  <input
                    type="radio"
                    name="planner-day"
                    checked={selected === day.date}
                    className="sr-only"
                    onChange={() => onChange(day.date)}
                  />
                  <span className="flex items-center gap-1 font-semibold">
                    {formatDay(day.relativeLabel, day.weekday)}{' '}
                    <span className="text-xs font-normal text-content-muted">
                      {day.date.slice(5)}
                    </span>
                  </span>
                  <span className="flex items-center gap-1 text-xs" data-suitability={band.tone}>
                    <Icon aria-hidden="true" className="size-3" />
                    {day.bestScore ?? '—'} · {band.text}
                  </span>
                  {best?.date === day.date && (
                    <span className="text-xs font-semibold text-content-muted">Best day</span>
                  )}
                </label>
              );
            })}
      </div>
    </fieldset>
  );
}
