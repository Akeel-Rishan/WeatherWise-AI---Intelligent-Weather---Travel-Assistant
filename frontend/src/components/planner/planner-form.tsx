import { RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { LocationSearch } from '@/components/location/location-search';
import type { PlannerState } from '@/lib/planner/search-params';
import type { ActivityCatalog, ActivityPlan } from '@/types/activities';
import { ActivityPicker } from './activity-picker';
import { DayPicker } from './day-picker';
import { DurationSelect } from './duration-select';

export function PlannerForm({
  state,
  items,
  plan,
  onUpdate,
  onReset,
  loading,
  dateError,
}: {
  state: PlannerState;
  items: ActivityCatalog['activities'];
  plan?: ActivityPlan;
  onUpdate: (changes: Partial<PlannerState>) => void;
  onReset: () => void;
  loading: boolean;
  dateError?: string;
}) {
  const active = items.find((item) => item.id === state.activity);
  return (
    <section
      aria-label="Plan settings"
      className="grid min-w-0 gap-4 rounded-2xl border bg-card p-4 shadow-xs sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Activity plan</h2>
        <Button type="button" variant="ghost" className="min-h-11" onClick={onReset}>
          <RotateCcw aria-hidden="true" />
          Reset
        </Button>
      </div>
      <div className="grid min-w-0 items-start gap-4 sm:grid-cols-[minmax(0,1fr)_12rem]">
        <div className="min-w-0 space-y-2">
          <label htmlFor="planner-location" className="block text-sm font-semibold">
            Location
          </label>
          <LocationSearch
            inputId="planner-location"
            variant="inline"
            showGeolocate
            commitToGlobal={false}
            placeholder={state.location?.displayName}
            onSelect={(location) => onUpdate({ location, date: undefined })}
          />
          {state.location && (
            <p className="wrap-anywhere text-xs text-content-muted">
              Planning for {state.location.displayName}
            </p>
          )}
        </div>
        {active && (
          <DurationSelect
            value={state.durationHours}
            defaultHours={active.defaultDurationHours}
            onChange={(durationHours) => onUpdate({ durationHours })}
          />
        )}
      </div>
      <ActivityPicker
        items={items}
        selected={state.activity}
        onChange={(activity) => onUpdate({ activity, durationHours: undefined })}
      />
      {active && state.location && (
        <DayPicker
          outlook={plan?.outlook}
          selected={state.date ?? plan?.date}
          onChange={(date) => onUpdate({ date })}
        />
      )}
      {dateError && (
        <p role="alert" className="text-sm text-danger-text">
          {dateError}
        </p>
      )}
      <p aria-live="polite" className="min-h-4 text-xs text-content-muted">
        {loading ? 'Updating…' : ''}
      </p>
    </section>
  );
}
