import { CalendarSearch } from 'lucide-react';

export function PlannerEmptyState({
  location,
  activity,
}: {
  location: boolean;
  activity: boolean;
}) {
  const text =
    !location && !activity
      ? 'Choose a location and activity to see suitable hours.'
      : !location
        ? 'Choose a location for this activity.'
        : 'Choose an activity to see suitable hours.';
  return (
    <section className="flex min-h-36 items-center gap-4 rounded-2xl border bg-card p-4">
      <CalendarSearch aria-hidden="true" className="size-6 shrink-0 text-brand-text" />
      <p className="text-sm text-content-muted">{text}</p>
    </section>
  );
}
