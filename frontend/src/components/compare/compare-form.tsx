import { ActivityPicker } from '@/components/planner/activity-picker';
import { DurationSelect } from '@/components/planner/duration-select';
import type { ActivityCatalog } from '@/types/activities';
import type { ComparePlace, Comparison } from '@/types/compare';
import type { CompareState } from '@/lib/compare/search-params';
import { DestinationChips } from './destination-chips';
import { DestinationPresets } from './destination-presets';
import { RangePicker } from './range-picker';

export function CompareForm({
  state,
  activities,
  errors,
  window,
  message,
  onChange,
  onAdd,
  onRemove,
  onMove,
}: {
  state: CompareState;
  activities: ActivityCatalog['activities'];
  errors: { path: string; message: string }[];
  window?: Comparison['availableWindow'];
  message?: string | null;
  onChange: (patch: Partial<CompareState>) => void;
  onAdd: (place: ComparePlace) => void;
  onRemove: (index: number) => void;
  onMove: (index: number, direction: -1 | 1) => void;
}) {
  const active = activities.find((a) => a.id === state.activity);
  return (
    <section
      aria-label="Comparison settings"
      className="grid min-w-0 gap-5 rounded-2xl border bg-card p-4 sm:p-5"
    >
      <DestinationChips
        destinations={state.destinations}
        onAdd={onAdd}
        onRemove={onRemove}
        onMove={onMove}
        message={message}
      />
      {errors
        .filter((e) => e.path.startsWith('destinations'))
        .map((e) => (
          <p role="alert" className="text-sm text-danger-text" key={e.path + e.message}>
            {e.message}
          </p>
        ))}
      <DestinationPresets onSelect={(destinations) => onChange({ destinations })} />
      <ActivityPicker
        items={activities}
        selected={state.activity}
        onChange={(activity) => onChange({ activity, durationHours: undefined })}
      />
      {errors
        .filter((e) => e.path === 'activity')
        .map((e) => (
          <p role="alert" className="text-sm text-danger-text" key={e.message}>
            {e.message}
          </p>
        ))}
      {active && (
        <div className="max-w-xs">
          <DurationSelect
            defaultHours={active.defaultDurationHours}
            value={state.durationHours}
            onChange={(durationHours) => onChange({ durationHours })}
          />
        </div>
      )}
      <RangePicker state={state} onChange={onChange} window={window} errors={errors} />
    </section>
  );
}
