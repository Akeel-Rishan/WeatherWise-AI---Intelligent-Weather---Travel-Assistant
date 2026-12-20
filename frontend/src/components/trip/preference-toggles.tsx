import { preferenceIds, type Preference } from '@/types/trip';
import { titleCase } from '@/lib/trip/format';
const copy: Record<Preference, string> = {
  avoid_rain: 'Prefer drier windows',
  avoid_heat: 'Avoid hotter hours',
  early_riser: 'Start the morning at 5 AM',
  with_children: 'Prefer gentler conditions',
  carry_light: 'Leave optional items off the list',
};
export function PreferenceToggles({
  value,
  onChange,
}: {
  value: Preference[];
  onChange: (value: Preference[]) => void;
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-semibold">Preferences</legend>
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {preferenceIds.map((id) => (
          <label
            key={id}
            className="flex min-h-11 items-center gap-3 rounded-xl border p-2.5 has-checked:bg-accent"
          >
            <input
              type="checkbox"
              checked={value.includes(id)}
              onChange={() =>
                onChange(value.includes(id) ? value.filter((item) => item !== id) : [...value, id])
              }
            />
            <span className="text-sm">
              <span className="block font-medium">{titleCase(id)}</span>
              <span className="text-content-muted">{copy[id]}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
