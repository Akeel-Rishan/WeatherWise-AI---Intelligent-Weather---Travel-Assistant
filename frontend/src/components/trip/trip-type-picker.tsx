import {
  BriefcaseBusiness,
  Camera,
  Car,
  Compass,
  Mountain,
  User,
  Users,
  Waves,
} from 'lucide-react';
import { tripTypeIds, type TravelWindow, type TripType } from '@/types/trip';
import { titleCase } from '@/lib/trip/format';
const icons = {
  family_vacation: Users,
  solo_travelling: User,
  adventure_travel: Compass,
  business_travel: BriefcaseBusiness,
  beach_holiday: Waves,
  hiking_trip: Mountain,
  sightseeing: Camera,
  road_trip: Car,
};
export function TripTypePicker({
  value,
  types,
  onChange,
}: {
  value: TripType;
  types: TravelWindow['tripTypes'];
  onChange: (value: TripType) => void;
}) {
  return (
    <fieldset className="min-w-0 space-y-2">
      <legend className="text-sm font-semibold">Trip type</legend>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {tripTypeIds.map((id) => {
          const Icon = icons[id];
          return (
            <label
              key={id}
              className="relative flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-2 py-2 text-sm has-checked:border-primary has-checked:bg-accent has-focus-visible:ring-2 has-focus-visible:ring-ring sm:px-3"
            >
              <input
                className="sr-only"
                type="radio"
                name="trip-type"
                checked={value === id}
                onChange={() => onChange(id)}
              />
              <Icon aria-hidden className="size-4 shrink-0" />
              {types.find((type) => type.id === id)?.label ?? titleCase(id)}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
