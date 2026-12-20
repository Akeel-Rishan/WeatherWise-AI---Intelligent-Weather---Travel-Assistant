import { LocationSearch } from '@/components/location/location-search';
import { Button } from '@/components/ui/button';
import { toComparisonPlace } from '@/lib/compare/presets';
import { tripDefaults, type TripState } from '@/lib/trip/search-params';
import type { ActivityCatalog } from '@/types/activities';
import type { TravelWindow } from '@/types/trip';
import { ActivityMultiPicker } from './activity-multi-picker';
import { PreferenceToggles } from './preference-toggles';
import { TripDates } from './trip-dates';
import { TripTypePicker } from './trip-type-picker';

export function TripForm({
  state,
  window,
  catalog,
  rangeLabel,
  issues,
  update,
}: {
  state: TripState;
  window?: TravelWindow;
  catalog: ActivityCatalog['activities'];
  rangeLabel?: string;
  issues: { path: string; message: string }[];
  update: (patch: Partial<TripState>) => void;
}) {
  const profile = window?.tripTypes.find((type) => type.id === state.tripType);
  const issue = (...paths: string[]) =>
    issues.find((item) =>
      paths.some((path) => item.path === path || item.path.startsWith(path + '.')),
    )?.message;
  return (
    <section
      aria-label="Trip inputs"
      className="grid min-w-0 gap-5 rounded-2xl border bg-card p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-semibold">Plan your trip</h2>
        <Button
          variant="ghost"
          className="min-h-11"
          onClick={() => update({ ...tripDefaults, startDate: undefined, when: undefined })}
        >
          Reset
        </Button>
      </div>
      <div className="w-full max-w-lg">
        <label htmlFor="trip-location" className="mb-2 block text-sm font-semibold">
          Destination
        </label>
        {state.destination && (
          <p className="mb-2 wrap-anywhere text-sm">
            {state.destination.name}
            {state.destination.admin1 ? ' · ' + state.destination.admin1 : ''}
          </p>
        )}
        <LocationSearch
          inputId="trip-location"
          variant="inline"
          commitToGlobal={false}
          showGeolocate
          onSelect={(location) =>
            update({
              destination: toComparisonPlace(location),
              startDate: undefined,
              when: undefined,
              days: 3,
            })
          }
        />
        {issue('destination') && (
          <p role="alert" className="mt-2 text-sm text-danger-text">
            {issue('destination')}
          </p>
        )}
      </div>
      <TripTypePicker
        value={state.tripType}
        types={window?.tripTypes ?? []}
        onChange={(tripType) => update({ tripType })}
      />
      <ActivityMultiPicker
        activities={catalog}
        value={state.activities}
        defaults={profile?.defaults ?? []}
        max={window?.maxActivities ?? 4}
        onChange={(activities) => update({ activities })}
      />
      {issue('tripType', 'activities', 'preferences') && (
        <p role="alert" className="text-sm text-danger-text">
          {issue('tripType', 'activities', 'preferences')}
        </p>
      )}
      <PreferenceToggles
        value={state.preferences}
        onChange={(preferences) => update({ preferences })}
      />
      <TripDates
        state={state}
        window={window}
        rangeLabel={rangeLabel}
        error={issue('startDate', 'days', 'when')}
        update={update}
      />
    </section>
  );
}
