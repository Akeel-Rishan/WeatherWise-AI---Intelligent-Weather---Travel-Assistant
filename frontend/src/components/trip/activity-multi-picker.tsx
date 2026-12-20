import type { ActivityCatalog } from '@/types/activities';
import type { TripState } from '@/lib/trip/search-params';

export function ActivityMultiPicker({
  activities,
  value,
  defaults,
  max,
  onChange,
}: {
  activities: ActivityCatalog['activities'];
  value: TripState['activities'];
  defaults: TripState['activities'];
  max: number;
  onChange: (value: TripState['activities']) => void;
}) {
  return (
    <fieldset className="min-w-0 space-y-2">
      <legend className="text-sm font-semibold">Activities</legend>
      <p className="text-sm text-content-muted">
        Leave empty to use suggestions for this trip type.
        {defaults.length > 0 &&
          ' Defaults: ' +
            defaults
              .map((id) => activities.find((item) => item.id === id)?.label ?? id)
              .join(', ') +
            '.'}
      </p>
      <div className="flex flex-wrap gap-2">
        {activities.map(({ id, label }) => {
          const checked = value.includes(id);
          return (
            <label
              key={id}
              className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-3 text-sm has-checked:bg-accent has-disabled:opacity-60"
            >
              <input
                type="checkbox"
                checked={checked}
                disabled={!checked && value.length >= max}
                onChange={() =>
                  onChange(checked ? value.filter((item) => item !== id) : [...value, id])
                }
              />
              {label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
