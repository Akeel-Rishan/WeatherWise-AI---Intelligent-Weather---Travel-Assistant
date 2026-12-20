import {
  Bike,
  Binoculars,
  CalendarDays,
  Camera,
  Compass,
  Footprints,
  Goal,
  Mountain,
  Sandwich,
  Trophy,
  Waves,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ActivityCatalog } from '@/types/activities';
const icons = {
  Bike,
  Binoculars,
  CalendarDays,
  Camera,
  Footprints,
  Goal,
  Mountain,
  Sandwich,
  Trophy,
  Waves,
};

export function ActivityPicker({
  items,
  selected,
  onChange,
}: {
  items: ActivityCatalog['activities'];
  selected?: string;
  onChange: (id: string) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold">Activity</legend>
      <div
        role="radiogroup"
        aria-label="Activity"
        className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-5"
      >
        {items.map((item) => {
          const Icon = icons[item.iconKey as keyof typeof icons] ?? Compass;
          const checked = selected === item.id;
          return (
            <label
              key={item.id}
              title={item.description}
              className={cn(
                'flex min-h-12 min-w-0 cursor-pointer items-center gap-2 rounded-xl border px-2.5 py-2 text-sm focus-within:ring-2 focus-within:ring-ring',
                checked
                  ? 'border-primary bg-accent font-semibold text-accent-foreground'
                  : 'bg-background hover:bg-muted',
              )}
            >
              <input
                type="radio"
                name="planner-activity"
                className="sr-only"
                aria-label={item.label}
                checked={checked}
                onChange={() => onChange(item.id)}
              />
              <Icon aria-hidden="true" className="size-4 shrink-0" />
              <span className="min-w-0 wrap-anywhere">{item.label}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
